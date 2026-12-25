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

/** A landmark counts as seen at this visibility or more. */
export const VIS = 0.5

/**
 * Body helper over one frame. Geometry uses world landmarks (metres), visibility comes from the image landmarks.
 * Works when only one side of the body faces the camera: MediaPipe still returns the far side, but those points are
 * guesses (low visibility), so every helper prefers the side it can actually see.
 */
export interface Body {
  /** The side the camera sees best. Sticky between frames when you pass the last frame's side to makeBody. */
  side: Side
  /** Angle at joint b on the more visible side (or the side given). */
  ang(a: Joint, b: Joint, c: Joint, side?: Side): number
  /** Smaller of the left and right angles (the more bent side). Uses only the side in view when one is hidden. */
  minAng(a: Joint, b: Joint, c: Joint): number
  maxAng(a: Joint, b: Joint, c: Joint): number
  /** Torso tilt from vertical in degrees: 0 = upright, 90 = lying flat. */
  lean(): number
  /** Horizontal distance between the left and right joint (metres). NaN unless both are in view, so checks that need it don't fire. */
  width(j: Joint): number
  /** True when every listed joint is visible on both sides. */
  visible(joints: Joint[], min?: number): boolean
  /** True when every listed joint is visible on this side. */
  visibleSide(joints: Joint[], side: Side, min?: number): boolean
  /** True when every listed joint is visible on at least one side: enough to count from a side-on camera. */
  seen(joints: Joint[], min?: number): boolean
}

const ALL: Joint[] = ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle']

export function makeBody(world: Pt[], visibility: number[], prefer?: Side): Body {
  const v = (s: Side, j: Joint) => visibility[IDX[s][j]] ?? 0
  const score = (s: Side) => ALL.reduce((sum, j) => sum + v(s, j), 0)
  const l = score('left'), r = score('right')
  // Switch sides only when the other side is clearly better, so the angle doesn't jump between frames.
  const side: Side = prefer && Math.abs(l - r) < 0.6 ? prefer : l >= r ? 'left' : 'right'
  const p = (s: Side, j: Joint) => world[IDX[s][j]]
  const ang = (a: Joint, b: Joint, c: Joint, s: Side = side) => angle(p(s, a), p(s, b), p(s, c))
  const okSide = (js: Joint[], s: Side, min = VIS) => js.every((j) => v(s, j) >= min)
  /** Angles from each side whose three joints are in view; both when neither is (best guess). */
  const both = (a: Joint, b: Joint, c: Joint) => {
    const sides = (['left', 'right'] as const).filter((s) => okSide([a, b, c], s, 0.35))
    return (sides.length ? sides : (['left', 'right'] as const)).map((s) => ang(a, b, c, s))
  }
  const tilt = (sh: Pt, hip: Pt) => {
    const d = [sh.x - hip.x, sh.y - hip.y, (sh.z ?? 0) - (hip.z ?? 0)]
    return (Math.acos(Math.min(1, Math.abs(d[1]) / (Math.hypot(...d) || 1))) * 180) / Math.PI
  }
  const mid = (j: Joint) => {
    const a = p('left', j), b = p('right', j)
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z ?? 0) + (b.z ?? 0)) / 2 }
  }
  return {
    side,
    ang,
    minAng: (a, b, c) => Math.min(...both(a, b, c)),
    maxAng: (a, b, c) => Math.max(...both(a, b, c)),
    lean: () => {
      const torso: Joint[] = ['shoulder', 'hip']
      if (okSide(torso, 'left', 0.35) && okSide(torso, 'right', 0.35)) return tilt(mid('shoulder'), mid('hip'))
      return tilt(p(side, 'shoulder'), p(side, 'hip'))
    },
    width: (j) => (v('left', j) >= 0.35 && v('right', j) >= 0.35 ? Math.abs(p('left', j).x - p('right', j).x) : NaN),
    visible: (joints, min = VIS) => okSide(joints, 'left', min) && okSide(joints, 'right', min),
    visibleSide: (joints, s, min = VIS) => okSide(joints, s, min),
    seen: (joints, min = VIS) => okSide(joints, 'left', min) || okSide(joints, 'right', min),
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
    // The peak test also looks at the unsmoothed value: smoothing rounds off the deepest point of a fast rep.
    const reach = Math.max(s, this.sign * raw)
    if (s > back) this.best = Math.max(this.best, reach)
    if (!this.atPeak && reach >= target) this.atPeak = true
    // Same at the start position: a short pause there is enough, even if smoothing hasn't quite caught up.
    if (Math.min(s, this.sign * raw) > back) return null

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

/**
 * When the joints an exercise needs are not in view, say what to change, from where the image landmarks fall
 * (0–1 across and down the picture; MediaPipe still guesses points that are outside it).
 */
export function framingHint(image: (Pt & { visibility?: number })[], need: Joint[]): string {
  const pts = (['left', 'right'] as const).flatMap((s) => need.map((j) => image[IDX[s][j]]).filter(Boolean))
  if (!pts.length) return 'Step into the camera view'
  if (pts.some((p) => p.y > 1.02)) return 'Step back: your legs are out of the picture'
  if (pts.some((p) => p.y < -0.02)) return 'Step back: your arms or head are out of the picture'
  if (pts.some((p) => p.x < -0.02 || p.x > 1.02)) return 'Move to the middle of the picture'
  return 'Turn so one side of your body faces the camera, with nothing in front of you'
}
