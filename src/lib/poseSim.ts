// Simulated camera frames for testing the Vision Coach without a person in front of a camera.
// Builds a moving 3D skeleton (squat, push-up, bicep curl) and then damages it the way MediaPipe does on a real phone:
// the side turned away from the camera is guessed (low visibility, wrong positions), joints drop out for a few frames
// when an arm passes in front, and every point jitters. Used by tools/vision/eval.ts and the tests.

export interface P3 { x: number; y: number; z: number }
export interface SimFrame { t: number; world: P3[]; vis: number[] }
export interface SimOpts {
  view: 'side' | 'front'
  reps: number
  seed: number
  /** Scales every kind of damage (0 = perfect landmarks). */
  noise?: number
}
export type SimMove = 'squat' | 'push-up' | 'bicep-curl'

/** Small seeded random generator so every run is repeatable. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1
  const u = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32)
  const n = () => Math.sqrt(-2 * Math.log(u() + 1e-9)) * Math.cos(2 * Math.PI * u())
  return { u, n }
}

const rad = (d: number) => (d * Math.PI) / 180
const L = { left: { sh: 11, el: 13, wr: 15, hip: 23, kn: 25, an: 27, ft: 31 }, right: { sh: 12, el: 14, wr: 16, hip: 24, kn: 26, an: 28, ft: 32 } }

/** One side of the body in the sagittal plane (x forward, y down), given the movement amount 0 (start) … 1 (deepest). */
function pose(move: SimMove, a: number, depth: number) {
  if (move === 'squat') {
    const k = 175 - a * (175 - depth), bend = 180 - k
    const sa = rad(0.4 * bend), ta = rad(0.6 * bend), lean = rad(0.45 * bend)
    const an = { x: 0, y: 0.9 }, kn = { x: an.x + 0.45 * Math.sin(sa), y: an.y - 0.45 * Math.cos(sa) }
    const hip = { x: kn.x - 0.45 * Math.sin(ta), y: kn.y - 0.45 * Math.cos(ta) }
    const sh = { x: hip.x + 0.5 * Math.sin(lean), y: hip.y - 0.5 * Math.cos(lean) }
    const el = { x: sh.x + 0.28 * Math.sin(rad(60 * a + 20)), y: sh.y + 0.28 * Math.cos(rad(60 * a + 20)) }
    const wr = { x: el.x + 0.26, y: el.y }
    return { sh, el, wr, hip, kn, an, ft: { x: 0.15, y: 0.92 } }
  }
  if (move === 'push-up') {
    const e = 170 - a * (170 - depth)
    const d = Math.sqrt(0.3 ** 2 * 2 - 2 * 0.09 * Math.cos(rad(e)))
    const wr = { x: 0, y: 0 }, sh = { x: 0, y: -d }
    const el = { x: -Math.sqrt(Math.max(0, 0.09 - (d / 2) ** 2)), y: -d / 2 }
    const an = { x: -1.45, y: -0.08 }, hip = { x: (sh.x + an.x) * 0.5, y: (sh.y + an.y) * 0.5 }
    const kn = { x: (hip.x + an.x) / 2, y: (hip.y + an.y) / 2 }
    return { sh, el, wr, hip, kn, an, ft: { x: -1.5, y: 0 } }
  }
  const e = 170 - a * (170 - depth)
  const sh = { x: 0, y: -0.5 }, el = { x: 0, y: -0.22 }
  const wr = { x: 0.26 * Math.sin(rad(180 - e)), y: el.y + 0.26 * Math.cos(rad(180 - e)) }
  return { sh, el, wr, hip: { x: 0, y: 0 }, kn: { x: 0, y: 0.45 }, an: { x: 0, y: 0.9 }, ft: { x: 0.15, y: 0.92 } }
}

// Deepest angle of each rep: always a full rep by the coach's own rules (squat < 100°, push-up < 90°, curl < 50°).
const DEPTH: Record<SimMove, [number, number]> = { squat: [78, 94], 'push-up': [68, 84], 'bicep-curl': [30, 44] }

/** A whole set at 15 frames a second. */
export function simulate(move: SimMove, o: SimOpts): SimFrame[] {
  const r = rng(o.seed), k = o.noise ?? 1
  const frames: SimFrame[] = []
  const dt = 1000 / 15
  let t = 0
  // The movement amount over time: rest, then each rep down and up with its own speed and depth.
  const path: { a: number; depth: number }[] = []
  const rest = (s: number, d: number) => { for (let i = 0; i < s * 15; i++) path.push({ a: 0, depth: d }) }
  rest(1 + r.u(), 90)
  for (let i = 0; i < o.reps; i++) {
    const [lo, hi] = DEPTH[move], depth = lo + r.u() * (hi - lo)
    const n = Math.round((1.4 + r.u() * 1.6) * 15)
    for (let j = 0; j <= n; j++) path.push({ a: (1 - Math.cos((2 * Math.PI * j) / n)) / 2, depth })
    rest(0.2 + r.u() * 0.8, depth)
  }
  rest(1, 90)

  let drop = 0, dropJoint = 0
  for (const { a, depth } of path) {
    const s = pose(move, a, depth)
    const world: P3[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }))
    const vis = Array(33).fill(0.9)
    for (const side of ['left', 'right'] as const) {
      const near = o.view === 'front' || side === 'left'
      const half = side === 'left' ? -1 : 1
      for (const [name, idx] of Object.entries(L[side])) {
        const q = s[name as keyof typeof s]
        // Side view: x forward is across the picture, the two sides sit at different depths.
        // Front view: the body faces the camera, so forward is depth and the sides are across.
        const p = o.view === 'side' ? { x: q.x, y: q.y, z: half * 0.12 } : { x: half * 0.13, y: q.y, z: -q.x }
        const jit = near ? 0.012 : 0.06
        world[idx] = { x: p.x + r.n() * jit * k, y: p.y + r.n() * jit * k, z: p.z + r.n() * jit * k }
        vis[idx] = near ? 0.75 + r.u() * 0.23 : Math.max(0.02, 0.05 + r.u() * 0.3 * k + (1 - k) * 0.8)
      }
    }
    // An arm or the floor hides a near joint for a few frames now and then.
    if (drop <= 0 && r.u() < 0.03 * k) { drop = 3 + Math.floor(r.u() * 6); dropJoint = [13, 15, 25, 27][Math.floor(r.u() * 4)] }
    if (drop > 0) {
      drop--
      vis[dropJoint] = 0.15 + r.u() * 0.2
      const w = world[dropJoint]
      world[dropJoint] = { x: w.x + r.n() * 0.1, y: w.y + r.n() * 0.1, z: w.z + r.n() * 0.1 }
    }
    // MediaPipe world landmarks are centred on the hips.
    const cx = (world[23].x + world[24].x) / 2, cy = (world[23].y + world[24].y) / 2, cz = (world[23].z + world[24].z) / 2
    frames.push({ t, world: world.map((p) => ({ x: p.x - cx, y: p.y - cy, z: p.z - cz })), vis })
    t += dt
  }
  return frames
}
