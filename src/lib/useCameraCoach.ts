// The camera coach engine, shared by the Vision Coach page and the workout player.
// Runs MediaPipe pose tracking on the device, counts reps or times holds for any exercise, gives cues,
// and can say the count out loud. The camera stays on when the exercise changes (for whole workouts).
import { DrawingUtils, PoseLandmarker } from '@mediapipe/tasks-vision'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AutoHold, AutoReps, motion, planFor, readAngles, type Plan } from './autoCoach'
import { findRule, type ExerciseRule } from './exercises'
import { createLandmarker } from './landmarker'
import { findExercise } from './library'
import { describe, patches, PersonLock, type Pt, type Seen } from './personLock'
import { framingHint, makeBody, RepCounter, type Phase, type Side } from './pose'
import { Stabilizer } from './stabilize'
import { voiceActive } from './voice'

const FRAME_MS = 1000 / 15 // ~15 FPS keeps phones cool and is enough for exercise speed
const CUE_FRAMES = 4 // a rule's problem must last ~0.25 s before it shows (filters landmark noise)
const CUE_SHOW_MS = 2000
export const NO_WEBGL =
  'Pose tracking needs WebGL, which is turned off in this browser. In Chrome, turn on Settings → System → "Use graphics acceleration when available" and relaunch, or try another browser.'

export interface Live {
  mode: 'reps' | 'hold'
  reps: number
  partials: number
  holdSec: number
  phase: Phase
  /** Shown big at the bottom: a form cue, or what to do to get started. */
  cue: string
  /** How close to the yoga target, 0–100. */
  match?: number
  /** True once the whole body is in view and counting works. */
  ready: boolean
  /** Which joint is being followed, e.g. "knees". */
  tracking?: string
  fps: number
  /** Other people in view, ignored by the coach. */
  others: number
  /** The coached person stepped out (or is hidden behind someone). */
  lost: boolean
}
export const EMPTY: Live = { mode: 'reps', reps: 0, partials: 0, holdSec: 0, phase: 'hold', cue: '', ready: false, fps: 0, others: 0, lost: false }

/** One set's result, for saving. */
export interface SetResult { exerciseId: string; reps: number; holdSec?: number; formScore?: number; cues: string[] }

/** Counts one exercise: the hand-written rule when there is one, otherwise the automatic coach. */
interface Counter {
  mode: 'reps' | 'hold'
  reps(): number
  partials(): number
  holdMs: number
  badMs: number
  goodReps: number
  cues: Set<string>
  label?: string
  frame(body: ReturnType<typeof makeBody>, world: { x: number; y: number; z: number }[], dt: number, now: number, image: Pt[]):
    { event?: 'rep' | 'partial'; cue?: string; problem?: string; match?: number; phase?: Phase }
}

function ruleCounter(rule: ExerciseRule): Counter {
  const counter = rule.reps && new RepCounter(rule.reps)
  let streakCue = '', streak = 0, repHadCue = false
  const c: Counter = {
    mode: rule.hold ? 'hold' : 'reps', reps: () => counter?.reps ?? 0, partials: () => counter?.partials ?? 0,
    holdMs: 0, badMs: 0, goodReps: 0, cues: new Set(),
    frame(body, _w, dt, _now, image) {
      // One side in view is enough (a side-on camera hides the far side).
      if (!body.seen(rule.need)) return { problem: framingHint(image, rule.need) }
      const inPose = rule.hold ? rule.hold(body) : true
      if (rule.hold && inPose) c.holdMs += dt
      let event: 'rep' | 'partial' | undefined, cue: string | undefined
      if (counter && rule.reps) {
        const e = counter.update(rule.reps.metric(body))
        if (e === 'rep' && !repHadCue) c.goodReps++
        if (e === 'partial') cue = rule.reps.partialCue
        if (e) { event = e; repHadCue = false }
      }
      const failed = inPose ? rule.checks.find((k) => (k.when !== 'peak' || counter?.atPeak) && k.bad(body)) : undefined
      if (failed) {
        streak = streakCue === failed.cue ? streak + 1 : 1
        streakCue = failed.cue
        if (streak >= CUE_FRAMES) { cue = failed.cue; repHadCue = true; if (rule.hold) c.badMs += dt }
      } else { streak = 0; streakCue = '' }
      return { event, cue, problem: rule.hold && !inPose ? 'Get into position' : undefined, phase: counter?.phase }
    },
  }
  return c
}

function autoCounter(plan: Plan): Counter {
  const reps = plan.mode === 'reps' ? new AutoReps(plan.prefer) : undefined
  const hold = plan.mode === 'hold' ? new AutoHold(plan.target) : undefined
  let prev: { x: number; y: number; z: number }[] | undefined
  let speed = 0
  const c: Counter = {
    mode: plan.mode, reps: () => reps?.reps ?? 0, partials: () => reps?.partials ?? 0, holdMs: 0, badMs: 0, goodReps: 0, cues: new Set(),
    frame(body, world, dt, now, image) {
      if (!body.seen(['shoulder', 'hip'], 0.4)) return { problem: framingHint(image, ['shoulder', 'hip']) }
      const a = readAngles(body)
      if (hold) {
        speed = speed * 0.7 + motion(prev, world, dt) * 0.3
        prev = world.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0 }))
        const s = hold.update(a, speed, dt)
        c.holdMs = hold.holdMs
        c.badMs = hold.badMs
        return s
      }
      const s = reps!.update(a, now)
      c.label = reps!.metric ? { knee: 'knees', hip: 'hips', elbow: 'elbows', shoulder: 'arms' }[reps!.metric.split('-')[0]] : undefined
      if (s.event === 'rep' && !s.cue) c.goodReps++
      return s
    },
  }
  return c
}

export function counterFor(exerciseId: string): Counter {
  const rule = findRule(exerciseId)
  if (rule) return ruleCounter(rule)
  const e = findExercise(exerciseId)
  return autoCounter(e ? planFor(e) : { mode: 'reps', prefer: [], view: 'side' })
}

/** How to stand for this exercise, in one line. */
export function setupTip(exerciseId: string) {
  const rule = findRule(exerciseId), e = findExercise(exerciseId)
  const view = rule?.view ?? (e ? planFor(e).view : 'side')
  return `Prop your phone up about 2–3 m away and stand ${view === 'side' ? 'side-on to' : 'facing'} it, with your whole body in view.`
}

// ---- telling people apart ----
const MAX_PEOPLE = 3
const MODEL_KEY = 'swasthfit:poseModel'
/** The more accurate full model, unless this phone already proved too slow for it. */
function pickModel(): 'full' | 'lite' {
  try { if (localStorage.getItem(MODEL_KEY) === 'lite') return 'lite' } catch { /* private mode */ }
  return (navigator.hardwareConcurrency ?? 4) >= 4 ? 'full' : 'lite'
}
const SW = 64, SH = 48
function sampler() {
  const c = document.createElement('canvas')
  c.width = SW; c.height = SH
  return c.getContext('2d', { willReadFrequently: true })
}
/** Mean colour (0–1) of small patches on the head, chest, belly and thighs, from a tiny copy of the frame. */
function colours(ctx: CanvasRenderingContext2D | null, p: Pt[]): number[] {
  if (!ctx) return []
  const out: number[] = []
  for (const q of patches(p)) {
    const x = Math.round(q.x * SW), y = Math.round(q.y * SH)
    if (x < 1 || y < 1 || x > SW - 2 || y > SH - 2) { out.push(-1, -1, -1); continue }
    const d = ctx.getImageData(x - 1, y - 1, 3, 3).data
    let r = 0, g = 0, b = 0
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2] }
    out.push(r / 2295, g / 2295, b / 2295) // 9 pixels × 255
  }
  return out
}

// ---- speaking the count (the browser's own voice, works offline) ----
let lastSpoken = 0
export function say(text: string, urgent = false) {
  if (!('speechSynthesis' in window) || voiceActive()) return // the live voice coach does the talking then
  const now = Date.now()
  if (!urgent && now - lastSpoken < 2500) return
  lastSpoken = now
  if (urgent) speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = 1.05
  speechSynthesis.speak(u)
}
const SPEAK_KEY = 'swasthfit:speakCount'
const FACING_KEY = 'swasthfit:cameraFacing'
type Facing = 'user' | 'environment'
/** The camera the person used last (front or back), so a phone propped up facing them stays on the right one. */
const facingPref = (): Facing => { try { return localStorage.getItem(FACING_KEY) === 'environment' ? 'environment' : 'user' } catch { return 'user' } }
const saveFacing = (f: Facing) => { try { localStorage.setItem(FACING_KEY, f) } catch { /* private mode */ } }
/** Phones and tablets: before camera permission is given they often list only one camera, so offer the switch anyway. */
const touchDevice = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
export const speakPref = () => localStorage.getItem(SPEAK_KEY) !== 'off'
export const setSpeakPref = (on: boolean) => localStorage.setItem(SPEAK_KEY, on ? 'on' : 'off')

interface Run {
  stream: MediaStream
  lm: PoseLandmarker
  raf: number
  lastFrame: number
  counter: Counter
  shownCue: string
  shownUntil: number
  frames: number
  fpsSince: number
  fps: number
  lastHoldSay: number
  paused: boolean
  /** The app is in the background: nothing is counted until it's back. */
  away: boolean
  lock: PersonLock
  /** Everyone found in the last frame, for tapping to choose. */
  people: Seen[]
  sampler: CanvasRenderingContext2D | null
  /** Steadies the coached person's landmarks; reset when someone else is followed. */
  stab: Stabilizer
  /** The side the camera saw best last frame (kept unless the other side is clearly better). */
  side?: Side
  /** Hip position in the picture last frame, to notice a jump to another person. */
  hipAt?: Pt
  /** Pose model in use, and how long detection takes, to drop to the lighter model on slow phones. */
  model: 'full' | 'lite'
  detectMs: number
  detectN: number
  swapping: boolean
  /** True while changing between the front and back camera: frames are skipped. */
  switchingCamera: boolean
}

export interface Options {
  /** Called on every counted rep or half rep (for the voice coach). */
  onEvent?: (e: 'rep' | 'partial', live: Live, cue?: string) => void
}

export function useCameraCoach(exerciseId: string, opts: Options = {}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const run = useRef<Run | null>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'running'>('idle')
  const [error, setError] = useState('')
  const [live, setLive] = useState<Live>(EMPTY)
  const [facing, setFacing] = useState<Facing>(facingPref)
  const [cameras, setCameras] = useState(0)
  const [camerasKnown, setCamerasKnown] = useState(false) // true once the list has names, i.e. after permission
  const [speak, setSpeak] = useState(speakPref)
  const optsRef = useRef(opts)
  optsRef.current = opts
  const speakRef = useRef(speak)
  speakRef.current = speak

  // A new exercise gets a fresh counter; the camera stays on.
  useEffect(() => {
    if (run.current) run.current.counter = counterFor(exerciseId)
    setLive(EMPTY)
  }, [exerciseId])

  const stopAll = useCallback(() => {
    const r = run.current
    if (!r) return
    run.current = null
    cancelAnimationFrame(r.raf)
    r.stream.getTracks().forEach((t) => t.stop())
    r.lm.close()
    setStatus('idle')
  }, [])
  useEffect(() => stopAll, [stopAll]) // release the camera when leaving
  // In the background the camera would stay on (privacy light lit, battery used) with nobody watching:
  // pause at once, and turn it off after a minute away.
  useEffect(() => {
    let off = 0
    const onVis = () => {
      const r = run.current
      if (document.visibilityState === 'hidden') {
        if (r) r.away = true
        off = window.setTimeout(() => {
          if (!run.current) return
          stopAll()
          setError('The camera was turned off while SwasthFit was in the background. Tap Start to carry on.')
        }, 60_000)
      } else {
        clearTimeout(off)
        if (r) { r.away = false; r.lastFrame = 0 }
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => { clearTimeout(off); document.removeEventListener('visibilitychange', onVis) }
  }, [stopAll])
  const countCameras = useCallback(() => {
    navigator.mediaDevices?.enumerateDevices?.().then((d) => {
      const cams = d.filter((x) => x.kind === 'videoinput')
      setCameras(cams.length)
      setCamerasKnown(cams.some((c) => c.label))
    }).catch(() => {})
  }, [])
  useEffect(countCameras, [countCameras])

  /** Opens the front or back camera. Asks for exactly that one first, so phones don't hand back the same camera. */
  async function open(f: Facing) {
    const size = { width: 640, height: 480 }
    try {
      return await navigator.mediaDevices.getUserMedia({ video: { ...size, facingMode: { exact: f } }, audio: false })
    } catch (e) {
      const name = (e as { name?: string })?.name
      if (name !== 'OverconstrainedError' && name !== 'NotFoundError') throw e
      return navigator.mediaDevices.getUserMedia({ video: { ...size, facingMode: f }, audio: false }) // laptops: cameras without a direction
    }
  }

  async function start() {
    if (run.current) return
    setError('')
    const c = document.createElement('canvas')
    if (!(c.getContext('webgl2') || c.getContext('webgl'))) return setError(NO_WEBGL)
    setStatus('loading')
    try {
      const model = pickModel()
      const [lm, stream] = await Promise.all([createLandmarker(MAX_PEOPLE, model).catch(() => createLandmarker(MAX_PEOPLE, 'lite')), open(facing)])
      const video = videoRef.current!
      video.srcObject = stream
      await video.play()
      countCameras()
      const now = performance.now()
      run.current = { stream, lm, raf: 0, lastFrame: 0, counter: counterFor(exerciseId), shownCue: '', shownUntil: 0, frames: 0, fpsSince: now, fps: 0, lastHoldSay: 0, paused: false, away: false, lock: new PersonLock(), people: [], sampler: sampler(), stab: new Stabilizer(), model, detectMs: 0, detectN: 0, swapping: false, switchingCamera: false }
      setLive(EMPTY)
      setStatus('running')
      run.current.raf = requestAnimationFrame(loop)
    } catch (e) {
      setStatus('idle')
      setError(
        e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access in your browser settings and try again.'
          : e instanceof DOMException && e.name === 'NotFoundError'
            ? 'No camera was found on this device.'
            : e instanceof TypeError
              ? 'Could not download the pose model. Check your internet connection (it is needed only the first time).'
              : `Could not start the camera: ${e instanceof Error ? e.message : String(e)}`,
      )
    }
  }

  /** Front or back camera. Before starting it only changes which one opens; while running it swaps without losing the count. */
  async function chooseCamera(next: Facing) {
    const prev = facing
    const r = run.current
    if (!r) { setFacing(next); saveFacing(next); return }
    if (next === prev || r.switchingCamera) return
    r.switchingCamera = true
    setError('')
    const video = videoRef.current!
    const use = async (stream: MediaStream) => { r.stream = stream; video.srcObject = stream; await video.play() }
    r.stream.getTracks().forEach((t) => t.stop()) // most phones can't have two cameras open at once
    try {
      const stream = await open(next)
      if (run.current !== r) { stream.getTracks().forEach((t) => t.stop()); return } // stopped while switching
      await use(stream)
      r.lock = new PersonLock() // a new picture: pick the person again
      r.stab = new Stabilizer()
      r.people = []
      setFacing(next)
      saveFacing(next)
      const got = stream.getVideoTracks()[0]?.getSettings().facingMode
      if (got && got !== next) setError(`This device has no ${next === 'user' ? 'front' : 'back'} camera that SwasthFit can use.`)
    } catch {
      if (run.current === r) {
        await open(prev).then(use).catch(() => stopAll()) // put the old camera back
        setError(`Could not open the ${next === 'user' ? 'front' : 'back'} camera. It may be in use by another app.`)
      }
    } finally {
      r.switchingCamera = false
    }
  }
  const switchCamera = () => chooseCamera(facing === 'user' ? 'environment' : 'user')
  /** Show the switch when there's more than one camera, or on a phone before permission tells us how many. */
  const canSwitch = cameras > 1 || (touchDevice() && !camerasKnown)

  /** Follow the person at this point of the picture (0–1, as the user sees it) instead. */
  const chooseAt = useCallback((x: number, y: number) => {
    const r = run.current
    if (!r) return
    r.lock.choose(r.people, facing === 'user' ? 1 - x : x, y, performance.now())
  }, [facing])

  /** Start counting again from zero (a new set). */
  const resetCount = useCallback(() => {
    if (run.current) { run.current.counter = counterFor(exerciseId); run.current.shownUntil = 0 }
    setLive(EMPTY)
  }, [exerciseId])

  /** Stop counting during a rest (the camera stays on). */
  const setPaused = useCallback((p: boolean) => { if (run.current) run.current.paused = p }, [])

  /** The current set's numbers. */
  const result = useCallback((): SetResult | null => {
    const c = run.current?.counter
    if (!c) return null
    const reps = c.reps(), attempts = reps + c.partials(), holdSec = Math.floor(c.holdMs / 1000)
    const formScore = c.mode === 'hold'
      ? (c.holdMs ? Math.round((100 * (c.holdMs - c.badMs)) / c.holdMs) : undefined)
      : attempts ? Math.round((100 * c.goodReps) / attempts) : undefined
    return { exerciseId, reps, holdSec: c.mode === 'hold' ? holdSec : undefined, formScore, cues: [...c.cues] }
  }, [exerciseId])

  function loop(now: number) {
    const r = run.current
    if (!r) return
    r.raf = requestAnimationFrame(loop)
    if (now - r.lastFrame < FRAME_MS) return
    const dt = r.lastFrame ? Math.min(now - r.lastFrame, 250) : 0
    r.lastFrame = now
    const video = videoRef.current, canvas = canvasRef.current
    if (!video || !canvas || video.readyState < 2 || r.switchingCamera) return
    let res
    try {
      const t0 = performance.now()
      res = r.lm.detectForVideo(video, now)
      r.detectN++
      r.detectMs = r.detectMs ? r.detectMs * 0.95 + (performance.now() - t0) * 0.05 : performance.now() - t0
      // The full model is too slow on this phone (under ~12 frames a second): switch to the lite one, keep going.
      if (r.model === 'full' && !r.swapping && r.detectN > 30 && r.detectMs > 80) {
        r.swapping = true
        createLandmarker(MAX_PEOPLE, 'lite').then((lite) => {
          if (run.current !== r) return lite.close()
          r.lm.close(); r.lm = lite; r.model = 'lite'; r.swapping = false; r.detectMs = 0; r.detectN = 0
          try { localStorage.setItem(MODEL_KEY, 'lite') } catch { /* private mode */ }
        }).catch(() => { r.swapping = false; r.model = 'lite' })
      }
    } catch (e) {
      stopAll()
      setError(`Pose tracking stopped: ${e instanceof Error ? e.message : String(e)}`)
      return
    }
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    r.frames++
    if (now - r.fpsSince >= 1000) { r.fps = Math.round((r.frames * 1000) / (now - r.fpsSince)); r.frames = 0; r.fpsSince = now }

    const c = r.counter
    // Several people may be in view: follow only the one being coached.
    if (res.landmarks.length) r.sampler?.drawImage(video, 0, 0, SW, SH) // a tiny copy, for each person's colours
    const people = res.landmarks.map((p) => describe(p as Pt[], colours(r.sampler, p as Pt[])))
    r.people = people
    const me = r.lock.pick(people, now)
    const draw0 = new DrawingUtils(ctx)
    res.landmarks.forEach((p, i) => { if (i !== me) draw0.drawConnectors(p, PoseLandmarker.POSE_CONNECTIONS, { color: 'rgba(255,255,255,.35)', lineWidth: 1 }) })
    const image = me >= 0 ? res.landmarks[me] : undefined, world = me >= 0 ? res.worldLandmarks[me] : undefined
    let problem = '', step: ReturnType<Counter['frame']> = {}
    // Following someone new (or nobody): start the smoothing afresh so their joints don't blend.
    const hip = image ? { x: (image[23].x + image[24].x) / 2, y: (image[23].y + image[24].y) / 2 } : undefined
    if (!hip || (r.hipAt && Math.hypot(hip.x - r.hipAt.x, hip.y - r.hipAt.y) > 0.25)) { r.stab.reset(); r.side = undefined }
    r.hipAt = hip
    if (!image || !world) problem = r.lock.lost && people.length ? 'Waiting for you. Tap yourself if the coach should follow you' : r.lock.lost ? 'Step back into view' : 'Step into the camera view'
    else {
      const draw = new DrawingUtils(ctx)
      draw.drawConnectors(image, PoseLandmarker.POSE_CONNECTIONS, { color: '#22c55e', lineWidth: 3 })
      draw.drawLandmarks(image, { color: '#ffffff', fillColor: '#16a34a', radius: 3 })
      if (!r.paused && !r.away) {
        const holdBefore = c.holdMs
        const steady = r.stab.update(world as { x: number; y: number; z: number }[], image.map((p) => p.visibility ?? 0), now)
        const body = makeBody(steady.world, steady.vis, r.side)
        r.side = body.side
        step = c.frame(body, steady.world, dt, now, image as Pt[])
        problem = step.problem ?? ''
        if (step.cue) { r.shownCue = step.cue; r.shownUntil = now + CUE_SHOW_MS; c.cues.add(step.cue) }
        const spk = speakRef.current
        if (step.event) {
          if (spk) say(step.event === 'rep' ? String(c.reps()) : 'Half rep', true)
          optsRef.current.onEvent?.(step.event, snapshot(), step.cue)
        } else if (spk && step.cue) say(step.cue)
        // Holds: say the time every 10 s.
        const s = Math.floor(c.holdMs / 1000)
        if (spk && c.mode === 'hold' && s >= 10 && s % 10 === 0 && Math.floor(holdBefore / 1000) !== s && s !== r.lastHoldSay) { r.lastHoldSay = s; say(`${s} seconds`, true) }
      }
    }
    setLive(snapshot())

    function snapshot(): Live {
      return {
        mode: c.mode, reps: c.reps(), partials: c.partials(), holdSec: Math.floor(c.holdMs / 1000), phase: step.phase ?? 'hold',
        cue: now < r!.shownUntil ? r!.shownCue : problem, match: step.match, ready: !!image && !problem, tracking: c.label, fps: r!.fps,
        others: r!.lock.lost ? people.length : r!.lock.others, lost: r!.lock.lost,
      }
    }
  }

  return {
    videoRef, canvasRef, status, error, setError, live, start, stop: stopAll, switchCamera, chooseCamera, canSwitch, chooseAt, facing, cameras, resetCount, setPaused, result,
    speak, setSpeak: (on: boolean) => { setSpeakPref(on); setSpeak(on); if (!on && 'speechSynthesis' in window) speechSynthesis.cancel() },
  }
}
export type CameraCoach = ReturnType<typeof useCameraCoach>
