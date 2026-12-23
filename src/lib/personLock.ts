// Keeps the camera coach on one person when others walk through the frame.
// The pose model finds up to a few people each frame; this picks the one being coached and follows them by
// where they are, their size, body shape (shoulder width to torso length) and the colours of their face,
// top and legs. It is not face recognition: nothing is stored, and it forgets the person when the camera stops.

export interface Pt { x: number; y: number; visibility?: number }

/** What we know about one detected person in one frame. */
export interface Seen {
  /** Centre of the torso and its height, in picture units (0–1). */
  cx: number
  cy: number
  size: number
  /** Shoulder width / torso length: stays the same for one person, differs between people. */
  shape: number
  /** Mean colours (r, g, b, 0–1) of head, chest, belly and thighs; empty if not sampled. */
  colour: number[]
  /** Box around the body, for tapping. */
  box: [number, number, number, number]
}

const L = { nose: 0, ls: 11, rs: 12, lh: 23, rh: 24, lk: 25, rk: 26 }
const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

/** Where to sample colours for this person (picture units): head, chest, belly, both thighs. */
export function patches(p: Pt[]) {
  const sh = mid(p[L.ls], p[L.rs]), hp = mid(p[L.lh], p[L.rh])
  return [p[L.nose], { x: sh.x * 0.7 + hp.x * 0.3, y: sh.y * 0.7 + hp.y * 0.3 }, { x: sh.x * 0.3 + hp.x * 0.7, y: sh.y * 0.3 + hp.y * 0.7 },
    mid(p[L.lh], p[L.lk]), mid(p[L.rh], p[L.rk])]
}

export function describe(p: Pt[], colour: number[] = []): Seen {
  const sh = mid(p[L.ls], p[L.rs]), hp = mid(p[L.lh], p[L.rh])
  const torso = Math.max(dist(sh, hp), 1e-3)
  const xs = p.map((q) => q.x), ys = p.map((q) => q.y)
  return {
    cx: (sh.x + hp.x) / 2, cy: (sh.y + hp.y) / 2, size: torso, shape: dist(p[L.ls], p[L.rs]) / torso, colour,
    box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
  }
}

function colourGap(a: number[], b: number[]) {
  if (!a.length || a.length !== b.length) return 0.15 // unknown: neither helps nor rules out
  let s = 0, n = 0
  for (let i = 0; i < a.length; i += 3) {
    if (a[i] < 0 || b[i] < 0) continue // patch was off the picture
    s += (a[i] - b[i]) ** 2 + (a[i + 1] - b[i + 1]) ** 2 + (a[i + 2] - b[i + 2]) ** 2; n++
  }
  return n ? Math.sqrt(s / n) : 0.15 // average RGB distance per patch, 0 (same) to ~1.7
}

/** The person being coached. Call pick() every frame with everyone the model found. */
export class PersonLock {
  private me?: Seen
  private lastSeen = 0
  /** How many other people were in the last frame (to tell the user they are being ignored). */
  others = 0
  /** True while the coached person is out of view. */
  lost = false

  get locked() { return !!this.me }

  /** Index of the coached person in `people`, or -1 when they are not in view. */
  pick(people: Seen[], now: number): number {
    this.others = Math.max(0, people.length - 1)
    if (!people.length) { this.lost = !!this.me; return -1 }
    if (!this.me) {
      // First lock: the biggest person nearest the middle (the one who set the phone up and stepped back).
      const i = argmin(people, (s) => -s.size + Math.abs(s.cx - 0.5) * 0.25)
      return this.take(people[i], now, i)
    }
    const me = this.me, away = now - this.lastSeen
    const cost = (s: Seen) => {
      const move = dist({ x: s.cx, y: s.cy }, { x: me.cx, y: me.cy }) / me.size // in torso lengths
      const scale = Math.abs(Math.log(s.size / me.size))
      const shape = Math.abs(s.shape - me.shape)
      // Position matters most just after we saw them; after a while away only looks count.
      const w = away < 600 ? 1 : away < 3000 ? 0.3 : 0
      return w * (move * 0.8 + scale) + shape * 1.5 + colourGap(s.colour, me.colour) * 3
    }
    const i = argmin(people, cost), c = cost(people[i])
    // Accept the best match if it looks like them. After a long absence with nobody else around, take the one
    // person in view (lighting may have changed); with several people, wait for a clear match.
    const limit = away < 600 ? 1.6 : 1.0
    if (this.others === 0 && people.length === 1 && away > 8000) return this.take(people[i], now, i, true)
    if (c > limit) { this.lost = true; this.others = people.length; return -1 }
    return this.take(people[i], now, i)
  }

  /** Coach whoever is at (x, y) in picture units instead (the user tapped them). */
  choose(people: Seen[], x: number, y: number, now: number): number {
    const inside = people.map((s, i) => [s, i] as const).filter(([s]) => x >= s.box[0] - 0.03 && x <= s.box[2] + 0.03 && y >= s.box[1] - 0.05 && y <= s.box[3] + 0.03)
    const hit = inside.length ? inside : people.map((s, i) => [s, i] as const)
    if (!hit.length) return -1
    const [s, i] = hit.reduce((a, b) => (dist({ x: a[0].cx, y: a[0].cy }, { x, y }) <= dist({ x: b[0].cx, y: b[0].cy }, { x, y }) ? a : b))
    this.me = undefined
    return this.take(s, now, i, true)
  }

  reset() { this.me = undefined; this.lost = false; this.others = 0 }

  private take(s: Seen, now: number, i: number, fresh = false): number {
    const m = this.me
    // Remember them, slowly blending in new looks (turning round, lighting) so one odd frame can't steal the lock.
    this.me = !m || fresh ? { ...s, colour: [...s.colour] } : {
      ...s,
      size: m.size * 0.8 + s.size * 0.2,
      shape: m.shape * 0.95 + s.shape * 0.05,
      colour: !s.colour.length ? m.colour : m.colour.length === s.colour.length ? m.colour.map((v, k) => (v < 0 ? s.colour[k] : s.colour[k] < 0 ? v : v * 0.95 + s.colour[k] * 0.05)) : s.colour,
    }
    this.lastSeen = now
    this.lost = false
    return i
  }
}

function argmin<T>(xs: T[], f: (x: T) => number) {
  let best = 0, bv = Infinity
  xs.forEach((x, i) => { const v = f(x); if (v < bv) { bv = v; best = i } })
  return best
}
