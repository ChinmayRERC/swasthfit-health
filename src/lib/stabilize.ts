// Steadies MediaPipe landmarks before the coach reads angles from them.
// 1. One Euro filter (Casiez, Roussel & Vogel, CHI 2012): smooths jitter when you move slowly, follows quickly when
//    you move fast, so reps stay sharp but still poses don't shake.
// 2. Short dropouts: when a joint that was clearly visible suddenly drops (an arm passes in front, motion blur),
//    keep its last good position for up to HOLD_MS instead of using MediaPipe's guess, which is often far off.
// Pure code: no MediaPipe import, so it is testable.

export interface P3 { x: number; y: number; z: number }

const HOLD_MS = 450
const SEEN = 0.5
/** Metres per second: faster than any joint moves in exercise. */
const MAX_SPEED = 4

class OneEuro {
  private x?: number
  private dx = 0
  private t = 0
  private readonly minCutoff: number
  private readonly beta: number
  private readonly dCutoff: number
  constructor(minCutoff: number, beta: number, dCutoff = 1) { this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff }
  private static alpha(cutoff: number, dt: number) {
    const tau = 1 / (2 * Math.PI * cutoff)
    return 1 / (1 + tau / dt)
  }
  filter(v: number, tMs: number) {
    if (this.x === undefined) { this.x = v; this.t = tMs; return v }
    const dt = Math.max(1e-3, (tMs - this.t) / 1000)
    this.t = tMs
    const dxNow = (v - this.x) / dt
    this.dx += OneEuro.alpha(this.dCutoff, dt) * (dxNow - this.dx)
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx)
    this.x += OneEuro.alpha(cutoff, dt) * (v - this.x)
    return this.x
  }
}

export class Stabilizer {
  private f: OneEuro[][] = []
  private good: { p: P3; vis: number; t: number }[] = []
  private visS: number[] = []

  /** minCutoff in Hz, beta per metre-per-second: tuned for world landmarks (metres) at ~15 frames a second. */
  private readonly minCutoff: number
  private readonly beta: number
  constructor(minCutoff = 1.2, beta = 3) { this.minCutoff = minCutoff; this.beta = beta }

  reset() { this.f = []; this.good = []; this.visS = [] }

  update(world: P3[], vis: number[], tMs: number): { world: P3[]; vis: number[] } {
    const out: P3[] = [], ov: number[] = []
    for (let i = 0; i < world.length; i++) {
      let p = world[i], v = vis[i] ?? 0
      // Visibility is noisy too: a little smoothing stops joints flickering in and out.
      const vs = (this.visS[i] = this.visS[i] === undefined ? v : this.visS[i] * 0.4 + v * 0.6)
      const g = this.good[i]
      // A point that jumps further than a body can move in one frame (~4 m/s) is a bad guess, not motion.
      const jump = g && tMs - g.t < 200 && Math.hypot(p.x - g.p.x, p.y - g.p.y, (p.z ?? 0) - (g.p.z ?? 0)) > MAX_SPEED * Math.max(0.03, (tMs - g.t) / 1000)
      if (v >= SEEN && vs >= SEEN && !jump) this.good[i] = { p, vis: vs, t: tMs }
      else if (g && tMs - g.t <= HOLD_MS) { p = g.p; v = Math.max(vs, SEEN) } // bridge a short dropout
      else v = vs
      const fs = (this.f[i] ??= [0, 1, 2].map(() => new OneEuro(this.minCutoff, this.beta)))
      out.push({ x: fs[0].filter(p.x, tMs), y: fs[1].filter(p.y, tMs), z: fs[2].filter(p.z ?? 0, tMs) })
      ov.push(v)
    }
    return { world: out, vis: ov }
  }
}
