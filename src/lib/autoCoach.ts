// Camera coach for any exercise (the 22 in exercises.ts have hand-written rules; this covers everything else).
// Reps: finds the joint that moves the most and counts its cycles. Holds and yoga: times how long you hold still,
// and for yoga compares you with the pose's target angles (yogaTargets.ts, made from our animations).
// Pure functions and classes: no MediaPipe import, so it is testable.
import type { Exercise, Muscle } from '../types'
import type { Body, Joint } from './pose'
import { YOGA_TARGETS, type YogaTarget } from './yogaTargets.ts'

export type AngleName = 'knee' | 'hip' | 'elbow' | 'shoulder'
const TRIPLE: Record<AngleName, [Joint, Joint, Joint]> = {
  knee: ['hip', 'knee', 'ankle'], hip: ['shoulder', 'hip', 'knee'], elbow: ['shoulder', 'elbow', 'wrist'], shoulder: ['hip', 'shoulder', 'elbow'],
}
const NAMES = Object.keys(TRIPLE) as AngleName[]
const PART: Record<AngleName, string> = { knee: 'knees', hip: 'hips', elbow: 'elbows', shoulder: 'arms' }

/** Joint angles in one frame: 'knee-left', 'knee-right', … and 'lean'. Missing when the joint is out of view. */
export type Angles = Partial<Record<string, number>>

export function readAngles(b: Body): Angles {
  const out: Angles = {}
  for (const n of NAMES) {
    for (const side of ['left', 'right'] as const)
      if (b.visibleSide(TRIPLE[n], side)) out[`${n}-${side}`] = b.ang(...TRIPLE[n], side)
    // The side the camera sees best: keeps counting when the far side is hidden (side-on camera).
    if (b.visibleSide(TRIPLE[n], b.side)) out[`${n}-near`] = b.ang(...TRIPLE[n], b.side)
  }
  if (b.seen(['shoulder', 'hip'])) out.lean = b.lean()
  return out
}

export interface Plan {
  mode: 'reps' | 'hold'
  /** Joints most likely to move, from the exercise's muscles. */
  prefer: AngleName[]
  view: 'side' | 'front'
  target?: YogaTarget
}

const MOVES: Partial<Record<Muscle, AngleName[]>> = {
  quadriceps: ['knee', 'hip'], glutes: ['hip', 'knee'], hamstrings: ['knee', 'hip'], adductors: ['hip'], abductors: ['hip'], calves: ['knee'],
  'hip-flexors': ['hip'], abs: ['hip'], obliques: ['hip'], 'lower-back': ['hip'],
  biceps: ['elbow'], triceps: ['elbow'], forearms: ['elbow'], chest: ['elbow', 'shoulder'],
  shoulders: ['shoulder', 'elbow'], 'upper-back': ['shoulder', 'elbow'], traps: ['shoulder'],
}

export function planFor(e: Exercise): Plan {
  const prefer = [...new Set(e.primary.flatMap((m) => MOVES[m] ?? []))]
  const timedMoves = e.category === 'cardio' // jumping, marching…: count the moves, the timer runs anyway
  const hold = !timedMoves && (e.category === 'pranayama' || (e.rx.holdSec !== undefined && !e.rx.reps))
  return {
    mode: hold ? 'hold' : 'reps',
    prefer,
    view: prefer.length && prefer.every((p) => p === 'elbow' || p === 'shoulder') ? 'front' : 'side',
    target: e.kind === 'yoga' ? YOGA_TARGETS[e.id] : undefined,
  }
}

export interface Step { event?: 'rep' | 'partial'; cue?: string; problem?: string; angle?: number; match?: number }

/**
 * Counts reps of any movement. Watches every joint for ~3 s, locks on to the one with the biggest swing,
 * then counts each trip away from the start position and back. Thresholds adapt to the person's own range.
 */
export class AutoReps {
  reps = 0
  partials = 0
  /** e.g. 'knee-both' once locked. */
  metric?: string
  private hist = new Map<string, { t: number; v: number }[]>()
  private lo = Infinity
  private hi = -Infinity
  private startHigh = true
  private away = false
  private leftAt = false
  private ext = 0
  private repStart = 0
  private bestAmp = 0
  private gap = 0
  private asym = 0
  private smooth?: number
  /** The followed angle over the last few seconds, for a range that ignores one-frame glitches. */
  private recent: number[] = []
  private readonly prefer: AngleName[]

  constructor(prefer: AngleName[] = []) {
    this.prefer = prefer
  }

  /** Feed one frame. t in milliseconds. */
  update(a: Angles, t: number): Step {
    const vals: Record<string, number> = {}
    for (const n of NAMES) {
      const l = a[`${n}-left`], r = a[`${n}-right`]
      if (l !== undefined) vals[`${n}-left`] = l
      if (r !== undefined) vals[`${n}-right`] = r
      if (l !== undefined && r !== undefined) vals[`${n}-both`] = (l + r) / 2
      const near = a[`${n}-near`]
      if (near !== undefined) vals[`${n}-near`] = near
    }
    for (const [k, v] of Object.entries(vals)) {
      const h = this.hist.get(k) ?? []
      h.push({ t, v })
      while (h.length && h[0].t < t - 3000) h.shift()
      this.hist.set(k, h)
    }

    if (!this.metric) return this.tryLock()
    // Both sides followed but one is now hidden: carry on with the side still in view.
    const raw = vals[this.metric] ?? (this.metric.endsWith('-both') ? vals[this.metric.replace('-both', '-near')] : undefined)
    if (raw === undefined) {
      if (++this.gap > 45) this.unlock() // out of view for ~3 s: look again
      return { problem: `Keep your ${PART[this.metric.split('-')[0] as AngleName]} in view` }
    }
    this.gap = 0
    const n = this.metric.split('-')[0]
    const l = a[`${n}-left`], r = a[`${n}-right`]
    if (this.metric.endsWith('both') && l !== undefined && r !== undefined) this.asym = Math.max(this.asym, Math.abs(l - r))
    return this.step(raw, t)
  }

  private tryLock(): Step {
    let best = '', score = 0
    for (const [k, h] of this.hist) {
      if (h.length < 10) continue
      const vs = h.map((x) => x.v)
      const range = Math.max(...vs) - Math.min(...vs)
      const name = k.split('-')[0] as AngleName
      // A joint that keeps dropping out of view is a poor choice even if it seems to move a lot.
      const steady = Math.min(1, h.length / 40)
      const s = range * steady * (this.prefer.includes(name) ? 1.3 : 1) * (k.endsWith('both') ? 1.15 : k.endsWith('near') ? 1.1 : 1)
      if (s > score) { score = s; best = k }
    }
    if (score < 35) return { problem: 'Start moving: I will find your reps' }
    const h = this.hist.get(best)!
    const vs = h.map((x) => x.v)
    this.metric = best
    this.recent = []
    this.lo = Math.min(...vs)
    this.hi = Math.max(...vs)
    // The start position is where the movement began.
    this.startHigh = Math.abs(vs[0] - this.hi) < Math.abs(vs[0] - this.lo)
    this.smooth = undefined
    // Replay the window so the first rep (used to find the joint) still counts.
    let last: Step = {}
    for (const x of h) { const s = this.step(x.v, x.t); if (s.event) last = s }
    return { ...last, cue: last.event ? undefined : `Tracking your ${PART[best.split('-')[0] as AngleName]}` }
  }

  private unlock() {
    this.metric = undefined
    this.away = false
    this.leftAt = false
    this.lo = Infinity
    this.hi = -Infinity
  }

  private step(raw: number, t: number): Step {
    const v = (this.smooth = this.smooth === undefined ? raw : this.smooth * 0.5 + raw * 0.5)
    // Range from the 3rd to the 97th percentile of the last ~8 s: one bad frame can't stretch it.
    this.recent.push(v)
    if (this.recent.length > 120) this.recent.shift()
    if (this.recent.length >= 20) {
      const sorted = [...this.recent].sort((x, y) => x - y)
      const q = (f: number) => sorted[Math.floor(f * (sorted.length - 1))]
      this.lo = Math.min(q(0.03), this.lo + 0.02 * (q(0.03) - this.lo) + Math.max(0, q(0.03) - this.lo) * 0.05)
      this.hi = Math.max(q(0.97), this.hi + 0.02 * (q(0.97) - this.hi) - Math.max(0, this.hi - q(0.97)) * 0.05)
    } else {
      this.lo = Math.min(this.lo, v)
      this.hi = Math.max(this.hi, v)
    }
    const range = this.hi - this.lo
    const nearStart = this.startHigh ? v > this.lo + 0.65 * range : v < this.lo + 0.35 * range
    const farOut = this.startHigh ? v < this.lo + 0.35 * range : v > this.lo + 0.65 * range
    const start = this.startHigh ? this.hi : this.lo
    const left = Math.abs(v - start) > 0.2 * range // out of the start zone, maybe not far enough for a full rep
    if (left && !this.leftAt) { this.leftAt = true; this.ext = v }
    if (this.leftAt) this.ext = this.startHigh ? Math.min(this.ext, v) : Math.max(this.ext, v)
    if (farOut) this.away = true
    if (!this.leftAt) { this.repStart = t; return { angle: v } }
    if (!nearStart || left) return { angle: v }

    // Back at the start: a rep, or a half rep if it never got far.
    this.leftAt = false
    const amp = Math.abs(start - this.ext)
    if (!this.away) {
      if (amp < 0.25 * range) return { angle: v } // just a wobble
      this.partials++
      return { event: 'partial', cue: 'Go through your full range', angle: v }
    }
    this.away = false
    const dur = t - this.repStart
    this.repStart = t
    const asym = this.asym
    this.asym = 0
    if (amp < 0.7 * this.bestAmp) {
      this.partials++
      return { event: 'partial', cue: 'Go through your full range', angle: v }
    }
    this.bestAmp = Math.max(this.bestAmp, amp)
    this.reps++
    const cue = dur > 0 && dur < 700 ? 'Slow down: control each rep' : asym > 35 ? 'Keep both sides moving evenly' : undefined
    return { event: 'rep', cue, angle: v }
  }
}

/** Mirror-proof pair: [more bent side, straighter side]. */
const pair = (a: Angles, n: AngleName) => {
  const l = a[`${n}-left`], r = a[`${n}-right`]
  return l === undefined || r === undefined ? undefined : [Math.min(l, r), Math.max(l, r)]
}

const FIX: Record<AngleName, [[string, string], [string, string]]> = {
  // [too bent (user angle smaller): [bent side, straight side]], [too straight: [bent side, straight side]]
  knee: [['Straighten your bent knee a little', 'Straighten your legs'], ['Bend your knee more', 'Bend both knees more']],
  hip: [['Open your hips: lift your chest', 'Open your hips: lift your chest'], ['Fold more from your hips', 'Fold more from your hips']],
  elbow: [['Straighten your arm', 'Straighten your arms'], ['Bend your elbow more', 'Bend your elbows more']],
  shoulder: [['Raise your arm higher', 'Raise your arms higher'], ['Lower your arm a little', 'Lower your arms a little']],
}

/** How close a pose is to a yoga target (0–100) and the one fix that would help most. */
export function compare(a: Angles, target: YogaTarget): { match: number; cue?: string } | undefined {
  const errs: { e: number; cue: string }[] = []
  for (const n of NAMES) {
    const p = pair(a, n)
    if (!p) continue
    for (const i of [0, 1] as const) {
      const e = p[i] - target[n][i]
      errs.push({ e, cue: FIX[n][e < 0 ? 0 : 1][i] })
    }
  }
  if (a.lean !== undefined && target.lean < 60) {
    const e = a.lean - target.lean
    errs.push({ e, cue: e > 0 ? (target.lean < 20 ? 'Stand tall: keep your torso upright' : 'Lift your torso a little') : 'Lean further into the pose' })
  }
  if (errs.length < 3) return undefined
  const mean = errs.reduce((s, x) => s + Math.abs(x.e), 0) / errs.length
  const worst = errs.reduce((w, x) => (Math.abs(x.e) > Math.abs(w.e) ? x : w))
  return { match: Math.round(Math.max(0, Math.min(100, 100 - mean))), cue: Math.abs(worst.e) > 28 ? worst.cue : undefined }
}

/**
 * Times a hold. Once you stay still for a moment it remembers that pose and keeps timing while you hold it.
 * Moving to a new pose (e.g. the other side) starts a new hold.
 */
export class AutoHold {
  holdMs = 0
  badMs = 0
  match?: number
  private ref?: Angles
  private stillMs = 0
  private offMs = 0
  private readonly target?: YogaTarget

  constructor(target?: YogaTarget) {
    this.target = target
  }

  /** motion: average body-point speed in metres per second; dt in milliseconds. */
  update(a: Angles, motion: number, dt: number): Step & { holding: boolean } {
    this.stillMs = motion < 0.15 ? this.stillMs + dt : 0
    const vs = this.target ? compare(a, this.target) : undefined
    this.match = vs?.match
    if (!this.ref) {
      if (this.stillMs < 1000) return { holding: false, problem: 'Get into the pose and hold still', match: this.match, cue: vs?.cue }
      this.ref = { ...a }
      this.offMs = 0
    }
    const keys = Object.keys(this.ref).filter((k) => a[k] !== undefined)
    const diffs = keys.map((k) => Math.abs(a[k]! - this.ref![k]!))
    const mean = diffs.length ? diffs.reduce((s, d) => s + d, 0) / diffs.length : 99
    const holding = diffs.length >= 3 && mean < 15 && Math.max(...diffs) < 35
    if (holding) {
      this.holdMs += dt
      this.offMs = 0
      if (vs?.cue) this.badMs += dt
      for (const k of keys) this.ref[k] = this.ref[k]! * 0.97 + a[k]! * 0.03 // follow small settling
      return { holding, cue: vs?.cue, match: this.match }
    }
    this.offMs += dt
    if (this.offMs > 1500) this.ref = undefined // moved into a new pose
    return { holding, problem: 'Hold steady in your pose', match: this.match }
  }
}

/** Average speed (m/s) of the main body points between two frames of world landmarks. */
const POINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
export function motion(prev: { x: number; y: number; z: number }[] | undefined, cur: { x: number; y: number; z: number }[], dtMs: number) {
  if (!prev || dtMs <= 0) return 0
  const d = POINTS.reduce((s, i) => s + Math.hypot(cur[i].x - prev[i].x, cur[i].y - prev[i].y, cur[i].z - prev[i].z), 0) / POINTS.length
  return d / (dtMs / 1000)
}
