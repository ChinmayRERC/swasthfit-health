// Pose math for the AI Vision Coach (synopsis 5.5). Pure functions: no MediaPipe import, so it is testable.

export interface Pt { x: number; y: number; z?: number }
export type Side = 'left' | 'right'
export type Joint = 'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle' | 'foot'

// MediaPipe Pose landmark indices (33-point BlazePose topology).
const IDX: Record<Side, Record<Joint, number>> = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27, foot: 31 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28, foot: 32 },
}

/** Step 1: angle at B in degrees, θ = cos⁻¹[(BA·BC)/(|BA||BC|)]. */
export function angle(a: Pt, b: Pt, c: Pt): number {
  const ba = [a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0)]
  const bc = [c.x - b.x, c.y - b.y, (c.z ?? 0) - (b.z ?? 0)]
  const dot = ba[0] * bc[0] + ba[1] * bc[1] + ba[2] * bc[2]
  const len = Math.hypot(...ba) * Math.hypot(...bc)
  if (len === 0) return 180
  return (Math.acos(Math.max(-1, Math.min(1, dot / len))) * 180) / Math.PI
}

/** Body helper over one frame. Geometry uses world landmarks (metres), visibility comes from the image landmarks. */
export interface Body {
  side: Side
  /** Angle at joint b on the more visible side (or the side given). */
  ang(a: Joint, b: Joint, c: Joint, side?: Side): number
  /** Smaller of the left and right angles (the more bent side). */
  minAng(a: Joint, b: Joint, c: Joint): number
  maxAng(a: Joint, b: Joint, c: Joint): number
  /** Torso tilt from vertical in degrees: 0 = upright, 90 = lying flat. */
  lean(): number
  /** Horizontal distance between the left and right joint (metres). */
  width(j: Joint): number
  /** True when every listed joint is visible on both sides. */
  visible(joints: Joint[], min?: number): boolean
  /** True when every listed joint is visible on this side. */
  visibleSide(joints: Joint[], side: Side, min?: number): boolean
}

export function makeBody(world: Pt[], visibility: number[]): Body {
  const vis = (s: Side, js: Joint[]) => js.reduce((sum, j) => sum + (visibility[IDX[s][j]] ?? 0), 0)
  const all: Joint[] = ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle']
  const side: Side = vis('left', all) >= vis('right', all) ? 'left' : 'right'
  const p = (s: Side, j: Joint) => world[IDX[s][j]]
  const ang = (a: Joint, b: Joint, c: Joint, s: Side = side) => angle(p(s, a), p(s, b), p(s, c))
  const mid = (j: Joint) => {
    const l = p('left', j), r = p('right', j)
    return { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, z: ((l.z ?? 0) + (r.z ?? 0)) / 2 }
  }
  return {
    side,
    ang,
    minAng: (a, b, c) => Math.min(ang(a, b, c, 'left'), ang(a, b, c, 'right')),
    maxAng: (a, b, c) => Math.max(ang(a, b, c, 'left'), ang(a, b, c, 'right')),
    lean: () => {
      const s = mid('shoulder'), h = mid('hip')
      const v = [s.x - h.x, s.y - h.y, s.z - h.z]
      return (Math.acos(Math.min(1, Math.abs(v[1]) / (Math.hypot(...v) || 1))) * 180) / Math.PI
    },
    width: (j) => Math.abs(p('left', j).x - p('right', j).x),
    visible: (joints, min = 0.5) =>
      joints.every((j) => (visibility[IDX.left[j]] ?? 0) >= min && (visibility[IDX.right[j]] ?? 0) >= min),
    visibleSide: (joints, s, min = 0.5) => joints.every((j) => (visibility[IDX[s][j]] ?? 0) >= min),
  }
}

export type Phase = 'eccentric' | 'concentric' | 'hold'

export interface RepConfig {
  /** Which way the angle moves at the hardest point of the rep (squat: 'low', shoulder press: 'high'). */
  peak: 'low' | 'high'
  /** Angle that must be reached for a full rep. */
  target: number
  /** Angle that ends the rep (back at the start position). */
  back: number
  /** Going past this but not reaching target counts as a partial rep. */
  partial: number
}

/**
 * Steps 2–3: phase detection and two-threshold repetition counting.
 * A rep counts only after reaching `target` and returning past `back`; the gap between them stops jitter double-counting.
 */
export class RepCounter {
  reps = 0
  partials = 0
  atPeak = false
  phase: Phase = 'hold'
  private smooth?: number
  private best = -Infinity
  private readonly sign: number
  private readonly cfg: RepConfig

  constructor(cfg: RepConfig) {
    this.cfg = cfg
    this.sign = cfg.peak === 'low' ? -1 : 1 // work in "closer to peak = bigger"
  }

  update(raw: number): 'rep' | 'partial' | null {
    const prev = this.smooth
    this.smooth = prev === undefined ? raw : prev * 0.5 + raw * 0.5 // light smoothing against landmark noise
    if (prev !== undefined) {
      const d = this.smooth - prev
      this.phase = d < -1.5 ? 'eccentric' : d > 1.5 ? 'concentric' : 'hold'
    }

    const s = this.sign * this.smooth
    const target = this.sign * this.cfg.target, back = this.sign * this.cfg.back, partial = this.sign * this.cfg.partial
    if (s > back) this.best = Math.max(this.best, s)
    if (!this.atPeak && s >= target) this.atPeak = true
    if (s > back) return null

    // Back at the start position: decide what the last movement was.
    let event: 'rep' | 'partial' | null = null
    if (this.atPeak) {
      this.reps++
      event = 'rep'
    } else if (this.best >= partial) {
      this.partials++
      event = 'partial'
    }
    this.atPeak = false
    this.best = -Infinity
    return event
  }
}
