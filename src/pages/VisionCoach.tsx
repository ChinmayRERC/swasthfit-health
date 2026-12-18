// AI Vision Coach (synopsis 5.4–5.5): live pose tracking, rep counting and form cues, all on-device.
import Icon from '../components/Icon'
import { DrawingUtils, PoseLandmarker } from '@mediapipe/tasks-vision'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router-dom'
import { checkForm } from '../lib/ai'
import { setFormControls } from '../lib/agentTools'
import { attachCamera, detachCamera, noteToCoach, startVoice, subscribeVoice, voiceActive, voiceSnapshot } from '../lib/voice'
import { createLandmarker } from '../lib/landmarker'
import { EXERCISES, findRule, type ExerciseRule } from '../lib/exercises'
import { makeBody, RepCounter, type Phase } from '../lib/pose'
import { newId, today, upsert, useStore } from '../lib/store'
import { useSession } from '../lib/supabase'

const FRAME_MS = 1000 / 15 // ~15 FPS keeps phones cool and is enough for exercise speed
const CUE_FRAMES = 4 // a problem must persist ~0.25 s before we show it (filters landmark noise)
const CUE_SHOW_MS = 1500
const AI_CUE_SHOW_MS = 5000
const NO_WEBGL =
  'Pose tracking needs WebGL, which is turned off in this browser. In Chrome, turn on Settings → System → "Use graphics acceleration when available" and relaunch, or try another browser.'

// MediaPipe needs WebGL even on its CPU delegate (it uploads video frames as textures).
function hasWebGL() {
  const c = document.createElement('canvas')
  return !!(c.getContext('webgl2') || c.getContext('webgl'))
}

interface Stats { reps: number; partials: number; holdSec: number; phase: Phase; angle: number; cue: string; fps: number }
const EMPTY: Stats = { reps: 0, partials: 0, holdSec: 0, phase: 'hold', angle: 0, cue: '', fps: 0 }

interface Run {
  stream: MediaStream
  lm: PoseLandmarker
  rule: ExerciseRule
  counter?: RepCounter
  raf: number
  startedAt: Date
  lastFrame: number
  holdMs: number
  badHoldMs: number
  goodReps: number
  repHadCue: boolean
  cues: Set<string>
  streakCue: string
  streak: number
  shownCue: string
  shownUntil: number
  frames: number
  fpsSince: number
  fps: number
}

export default function VisionCoach({ exerciseId: initial }: { exerciseId?: string }) {
  // The voice coach opens /vision-coach?exercise=<id>&autostart=1
  const [params] = useSearchParams()
  const [exerciseId, setExerciseId] = useState(() => [initial, params.get('exercise')].find((id) => id && findRule(id)) ?? 'squat')
  const [status, setStatus] = useState<'idle' | 'loading' | 'running'>('idle')
  const [error, setError] = useState('')
  const [stats, setStats] = useState<Stats>(EMPTY)
  const [saved, setSaved] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const run = useRef<Run | null>(null)
  const weightKg = useStore('profile')?.weightKg ?? 65
  const signedIn = !!useSession()
  const [aiBusy, setAiBusy] = useState(false)
  const rule = findRule(exerciseId)!
  const voice = useSyncExternalStore(subscribeVoice, voiceSnapshot)
  const voiceOn = voice.state !== 'off' && voice.state !== 'error'

  useEffect(() => () => stop(false), []) // release the camera when leaving the page

  // Live coaching: while the camera runs and the voice coach is on, the coach sees 1 frame a second.
  const running = status === 'running'
  useEffect(() => {
    if (!running || !voiceOn || !videoRef.current) return
    attachCamera(videoRef.current)
    noteToCoach(`Camera form check started: ${rule.name} (${rule.view === 'side' ? 'side-on' : 'facing the camera'}). You can now see the user. Give one short tip to get set up.`, true)
    return () => detachCamera()
  }, [running, voiceOn, rule])

  // The voice coach can ask for the score or stop the check.
  const stopRef = useRef(() => {})
  stopRef.current = () => stop()
  useEffect(() => {
    if (!running) return
    setFormControls({
      status: () => {
        const r = run.current
        return { exercise: rule.name, reps: r?.counter?.reps ?? 0, halfReps: r?.counter?.partials ?? 0, heldSec: r ? Math.floor(r.holdMs / 1000) : 0, lastCue: r?.shownCue || undefined, cuesSoFar: r ? [...r.cues] : [] }
      },
      stop: () => stopRef.current(),
    })
    return () => setFormControls(null)
  }, [running, rule])

  // Voice coach: "check my squat form" picks the exercise and starts the camera hands-free.
  const autostart = useRef(false)
  useEffect(() => {
    const id = params.get('exercise')
    if (run.current) return
    if (id && findRule(id)) setExerciseId(id)
    if (params.get('autostart')) autostart.current = true
  }, [params])
  useEffect(() => {
    if (!autostart.current || run.current) return
    const wanted = params.get('exercise')
    if (wanted && findRule(wanted) && wanted !== exerciseId) return // wait for the exercise switch to render
    autostart.current = false
    void start() // runs after the render that picked the exercise, so start() sees the right rule
  }, [exerciseId, params])

  async function start() {
    setError('')
    setSaved('')
    if (!hasWebGL()) {
      setError(NO_WEBGL)
      return
    }
    setStatus('loading')
    try {
      const [lm, stream] = await Promise.all([
        createLandmarker(),
        navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false }),
      ])
      const video = videoRef.current!
      video.srcObject = stream
      await video.play()
      const now = performance.now()
      run.current = {
        stream, lm, rule, counter: rule.reps && new RepCounter(rule.reps), raf: 0, startedAt: new Date(),
        lastFrame: 0, holdMs: 0, badHoldMs: 0, goodReps: 0, repHadCue: false, cues: new Set(),
        streakCue: '', streak: 0, shownCue: '', shownUntil: 0, frames: 0, fpsSince: now, fps: 0,
      }
      setStats(EMPTY)
      setStatus('running')
      run.current.raf = requestAnimationFrame(loop)
    } catch (e) {
      setStatus('idle')
      setError(
        e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access in your browser settings and try again.'
          : e instanceof TypeError
            ? 'Could not download the pose model. Check your internet connection (it is needed only the first time).'
            : `Could not start the coach: ${e instanceof Error ? e.message : String(e)}`,
      )
    }
  }

  function loop(now: number) {
    const r = run.current
    if (!r) return
    r.raf = requestAnimationFrame(loop)
    if (now - r.lastFrame < FRAME_MS) return
    const dt = r.lastFrame ? now - r.lastFrame : 0
    r.lastFrame = now

    const video = videoRef.current!, canvas = canvasRef.current!
    let result
    try {
      result = r.lm.detectForVideo(video, now)
    } catch (e) {
      // e.g. the GL context was lost mid-session: stop instead of throwing every frame
      stop(false)
      setError(`Pose tracking stopped: ${e instanceof Error ? e.message : String(e)}`)
      return
    }
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    r.frames++
    if (now - r.fpsSince >= 1000) {
      r.fps = Math.round((r.frames * 1000) / (now - r.fpsSince))
      r.frames = 0
      r.fpsSince = now
    }

    const image = result.landmarks[0], world = result.worldLandmarks[0]
    let problem = '', angle = 0
    if (!image || !world) {
      problem = 'Step into the camera view'
    } else {
      const draw = new DrawingUtils(ctx)
      draw.drawConnectors(image, PoseLandmarker.POSE_CONNECTIONS, { color: '#22c55e', lineWidth: 3 })
      draw.drawLandmarks(image, { color: '#ffffff', fillColor: '#16a34a', radius: 3 })

      const body = makeBody(world, image.map((p) => p.visibility ?? 0))
      if (!body.visible(r.rule.need)) {
        problem = 'Step back so your whole body is visible'
      } else {
        const inPose = r.rule.hold ? r.rule.hold(body) : true
        if (r.rule.hold && inPose) r.holdMs += dt

        if (r.counter && r.rule.reps) {
          angle = r.rule.reps.metric(body)
          const event = r.counter.update(angle)
          if (event === 'rep' && !r.repHadCue) r.goodReps++
          if (event === 'partial') showCue(r, r.rule.reps.partialCue, now)
          if (event && voiceActive()) {
            // Rep notes for the voice coach: every rep as context, a spoken nudge every 3rd rep or on a half rep.
            const reps = r.counter.reps
            const note = event === 'rep'
              ? `reps: ${reps}${r.repHadCue && r.shownCue ? ` (form issue: ${r.shownCue})` : ' (clean)'}`
              : `half rep, not full range (reps still ${reps}). Cue: ${r.rule.reps.partialCue}`
            noteToCoach(note, event === 'partial' || reps % 3 === 0)
          }
          if (event) r.repHadCue = false
        }

        const failed = inPose
          ? r.rule.checks.find((c) => (c.when !== 'peak' || r.counter?.atPeak) && c.bad(body))
          : undefined
        if (failed) {
          r.streak = r.streakCue === failed.cue ? r.streak + 1 : 1
          r.streakCue = failed.cue
          if (r.streak >= CUE_FRAMES) {
            showCue(r, failed.cue, now)
            r.repHadCue = true
            if (r.rule.hold) r.badHoldMs += dt
          }
        } else {
          r.streak = 0
          r.streakCue = ''
        }
        if (r.rule.hold && !inPose) problem = 'Get into position'
      }
    }

    const cue = now < r.shownUntil ? r.shownCue : problem
    setStats({
      reps: r.counter?.reps ?? 0,
      partials: r.counter?.partials ?? 0,
      holdSec: Math.floor(r.holdMs / 1000),
      phase: r.counter?.phase ?? 'hold',
      angle: Math.round(angle),
      cue,
      fps: r.fps,
    })
  }

  /** Optional AI check: sends only this one frame (no video) to the coach-vision function. */
  async function askAi() {
    const r = run.current, video = videoRef.current
    if (!r || !video) return
    const frame = document.createElement('canvas')
    frame.width = 480
    frame.height = Math.round((480 * video.videoHeight) / video.videoWidth)
    frame.getContext('2d')!.drawImage(video, 0, 0, frame.width, frame.height)
    setAiBusy(true)
    try {
      const cue = await checkForm(frame.toDataURL('image/jpeg', 0.7), r.rule.name)
      if (run.current === r) {
        r.shownCue = `AI coach: ${cue}`
        r.shownUntil = performance.now() + AI_CUE_SHOW_MS
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setAiBusy(false)
    }
  }

  function stop(save = true) {
    const r = run.current
    if (!r) return
    run.current = null
    cancelAnimationFrame(r.raf)
    r.stream.getTracks().forEach((t) => t.stop())
    r.lm.close()
    setStatus('idle')
    if (!save) return

    const durationSec = Math.round((Date.now() - r.startedAt.getTime()) / 1000)
    const reps = r.counter?.reps ?? 0
    const attempts = reps + (r.counter?.partials ?? 0)
    const holdSec = Math.floor(r.holdMs / 1000)
    if (attempts === 0 && holdSec === 0) return setSaved('Nothing recorded, so no session was saved.')
    const formScore = r.rule.hold
      ? Math.round((100 * (r.holdMs - r.badHoldMs)) / r.holdMs)
      : Math.round((100 * r.goodReps) / attempts)
    upsert('sessions', {
      id: newId(),
      date: today(),
      startedAt: r.startedAt.toISOString(),
      durationSec,
      source: 'vision-coach',
      sets: [{ exerciseId: r.rule.id, reps, holdSec: r.rule.hold ? holdSec : undefined, formScore, cues: [...r.cues] }],
      // Calories = MET × body weight (kg) × hours.
      caloriesBurned: Math.round(r.rule.met * weightKg * (durationSec / 3600) * 10) / 10,
    })
    const result = r.rule.hold ? `Saved: held ${holdSec} s, form score ${formScore}%.` : `Saved: ${reps} reps, form score ${formScore}%.`
    setSaved(result)
    if (voiceActive()) noteToCoach(`Form check ended. ${result} Cues seen: ${[...r.cues].join('; ') || 'none'}. Sum it up in one or two sentences.`, true)
  }
  return (
    <section style={{ maxWidth: 720, margin: '0 auto', padding: '24px 16px' }}>
      <header className="page-header"><div><p className="eyebrow">Real-time form check</p><h1>Vision Coach</h1></div></header>

      <label>
        Exercise{' '}
        <select value={exerciseId} disabled={status !== 'idle'} onChange={(e) => setExerciseId(e.target.value)}>
          {(['exercise', 'yoga'] as const).map((kind) => (
            <optgroup key={kind} label={kind === 'yoga' ? 'Yoga' : 'Exercises'}>
              {EXERCISES.filter((e) => e.kind === kind).map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <p className="tip" style={{ margin: '12px 0' }}>
        Tip: stand {rule.view === 'side' ? 'side-on to' : 'facing'} the camera, about 2–3 m away, with your whole body in view.
        Video stays on your device unless you turn on the live voice coach, which sees 1 frame a second while it runs.
      </p>

      <div style={{ position: 'relative', background: '#18261F', borderRadius: 24, overflow: 'hidden', aspectRatio: '4 / 3' }}>
        {/* Mirrored like a selfie camera; the overlay is mirrored the same way so they line up. */}
        <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
        <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
        {running && (
          <>
            <div style={{ position: 'absolute', left: 16, top: 12, color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,.5)' }}>
              <div style={{ fontSize: 56, lineHeight: 1, fontWeight: 800 }}>{rule.hold ? `${stats.holdSec}s` : stats.reps}</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#C9DDD0' }}>{rule.hold ? 'held' : 'reps'}</div>
            </div>
            {!rule.hold && (
              <div style={{ position: 'absolute', right: 12, top: 12, display: 'grid', gap: 6, justifyItems: 'end' }}>
                <span style={{ padding: '6px 12px', borderRadius: 999, background: 'rgba(0,0,0,.45)', color: '#fff', fontSize: 13, fontWeight: 700 }}>Angle <span style={{ color: 'var(--saffron)' }}>{stats.angle}°</span></span>
                <span style={{ padding: '6px 12px', borderRadius: 999, background: 'rgba(0,0,0,.45)', color: '#fff', fontSize: 13, fontWeight: 700 }}>{stats.phase}</span>
              </div>
            )}
          </>
        )}
        {running && stats.cue && (
          <div role="status" aria-live="polite" style={{ position: 'absolute', left: '50%', bottom: 16, transform: 'translateX(-50%)', maxWidth: 'calc(100% - 24px)', padding: '10px 18px',
            borderRadius: 999, background: 'var(--saffron)', color: '#2B1A00', fontSize: 17, fontWeight: 800, textAlign: 'center' }}>
            {stats.cue}
          </div>
        )}
        {status === 'loading' && (
          <p style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#fff', margin: 0 }}>Loading pose model…</p>
        )}
      </div>

      <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: 8, margin: '12px 0' }}>
        {(rule.hold ? [['Held', `${stats.holdSec} s`]] : [['Reps', stats.reps], ['Half reps', stats.partials], ['Phase', stats.phase]]).concat([['Speed', `${stats.fps} FPS`]]).map(([k, v]) => (
          <div key={k} style={{ padding: '10px 12px', borderRadius: 14, background: '#fff', border: '1px solid var(--line)' }}>
            <dt className="muted" style={{ fontSize: 12, fontWeight: 600 }}>{k}</dt><dd style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{v}</dd>
          </div>
        ))}
      </dl>

      {running ? (
        <>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn-primary" style={{ flex: '1 1 160px', minHeight: 52 }} onClick={() => stop()}>End and save</button>
          {!voiceOn && signedIn && (
            <button className="btn-soft" style={{ flex: '1 1 200px', minHeight: 52 }} onClick={() => void startVoice()} title="The voice coach watches (1 frame a second) and talks you through it">
              <Icon name="mic" size={18} />Coach me live
            </button>
          )}
          <button className="btn-soft" style={{ flex: '1 1 220px', minHeight: 52 }} onClick={askAi} disabled={!signedIn || aiBusy} title={signedIn ? 'Sends one photo of this moment to the AI coach' : 'Sign in to use the AI form check'}>
            {aiBusy ? 'Checking…' : <><Icon name="spark" size={18} />Ask AI about my form</>}
          </button>
          </div>
          <p className="muted" style={{ fontSize: 13 }}>
            AI form check sends one photo of this moment to the AI coach (nothing is stored). Live tracking never leaves your device.
          </p>
        </>
      ) : (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn-primary" style={{ flex: '1 1 200px', minHeight: 52 }} onClick={start} disabled={status === 'loading'}><Icon name="camera" size={18} />Start camera</button>
          {signedIn && !voiceOn && (
            <button className="btn-soft" style={{ flex: '1 1 200px', minHeight: 52 }} onClick={() => { void startVoice(); void start() }} disabled={status === 'loading'}>
              <Icon name="mic" size={18} />Start with live voice coach
            </button>
          )}
        </div>
      )}
      {error && <p role="alert" style={{ color: '#dc2626' }}>{error}</p>}
      {saved && <p>{saved}</p>}
    </section>
  )
}

function showCue(r: Run, cue: string, now: number) {
  r.shownCue = cue
  r.shownUntil = now + CUE_SHOW_MS
  r.cues.add(cue)
}
