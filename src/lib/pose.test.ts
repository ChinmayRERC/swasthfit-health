// Self-check for pose math and rep counting. Run: npm test
import assert from 'node:assert/strict'
import { angle, makeBody, RepCounter } from './pose.ts'
import { EXERCISES } from './exercises.ts'

const near = (a: number, b: number, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`)
near(angle({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }), 90)
near(angle({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }), 180)

// Feed a smooth angle path so the smoothing filter sees realistic motion.
const run = (c: RepCounter, points: number[]) => {
  let last = points[0]
  for (const p of points) {
    for (let i = 1; i <= 10; i++) c.update(last + ((p - last) * i) / 10)
    last = p
  }
}
const squat = new RepCounter({ peak: 'low', target: 100, back: 160, partial: 130 })
run(squat, [170, 90, 170, 90, 170, 120, 170, 165, 170])
assert.equal(squat.reps, 2, 'two full squats')
assert.equal(squat.partials, 1, 'one half squat')

const press = new RepCounter({ peak: 'high', target: 160, back: 100, partial: 135 })
run(press, [90, 170, 90, 150, 90])
assert.equal(press.reps, 1)
assert.equal(press.partials, 1)

// Standing person facing the camera (world coords, y down): straight legs, upright torso.
const world = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }))
const put = (i: number, x: number, y: number) => (world[i] = { x, y, z: 0 })
put(11, 0.2, -0.5); put(12, -0.2, -0.5) // shoulders
put(13, 0.25, -0.2); put(14, -0.25, -0.2); put(15, 0.25, 0.05); put(16, -0.25, 0.05) // arms down
put(23, 0.1, 0); put(24, -0.1, 0); put(25, 0.1, 0.45); put(26, -0.1, 0.45); put(27, 0.1, 0.9); put(28, -0.1, 0.9)
put(31, 0.1, 0.95); put(32, -0.1, 0.95)
const b = makeBody(world, Array(33).fill(0.9))
near(b.ang('hip', 'knee', 'ankle'), 180)
near(b.lean(), 0)
assert.ok(b.visible(['hip', 'knee', 'ankle']))
assert.ok(!makeBody(world, Array(33).fill(0.1)).visible(['knee']))

assert.ok(EXERCISES.filter((e) => e.kind === 'exercise').length >= 15, '15+ exercises (synopsis)')
assert.equal(new Set(EXERCISES.map((e) => e.id)).size, EXERCISES.length, 'unique ids')
for (const e of EXERCISES) assert.ok(e.reps || e.hold, `${e.id} counts reps or holds`)
console.log('pose: all checks passed')

// Side-on camera: the right side is hidden (low visibility, guessed points). Counting must still work from the left.
{
  const vis = Array(33).fill(0.9)
  for (const i of [12, 14, 16, 24, 26, 28, 32]) vis[i] = 0.1
  const side = makeBody(world, vis)
  assert.equal(side.side, 'left')
  assert.ok(!side.visible(['hip', 'knee', 'ankle']), 'both sides are not in view')
  assert.ok(side.seen(['hip', 'knee', 'ankle']), 'one side is enough')
  assert.ok(Number.isNaN(side.width('knee')), 'no left-right width from one side')
  // A wild guess on the hidden side must not change the angle the coach reads.
  const bad = world.map((p) => ({ ...p }))
  bad[26] = { x: 0.6, y: 0.1, z: 0 }
  near(makeBody(bad, vis).minAng('hip', 'knee', 'ankle'), 180)
  // Sticky side: a small visibility edge for the other side doesn't flip it.
  const v2 = Array(33).fill(0.8)
  v2[25] = 0.7
  assert.equal(makeBody(world, v2, 'left').side, 'left')
}
console.log('pose (one side in view): all checks passed')
