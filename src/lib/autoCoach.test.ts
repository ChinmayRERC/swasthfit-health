// Self-check for the camera coach that works with any exercise. Run: npm test
import assert from 'node:assert/strict'
import { AutoHold, AutoReps, compare, planFor } from './autoCoach.ts'
import { findExercise, LIBRARY } from './library.ts'
import { YOGA_TARGETS } from './yogaTargets.ts'

// 15 frames a second; knees go 170° → 90° → 170° every 2 s, arms and hips barely move.
const frames = (cycle: (t: number) => number, secs: number) =>
  Array.from({ length: secs * 15 }, (_, i) => {
    const t = (i * 1000) / 15, k = cycle(t)
    return { t, a: { 'knee-left': k, 'knee-right': k + 3, 'hip-left': 170 - (170 - k) / 3, 'hip-right': 170 - (170 - k) / 3, 'elbow-left': 160 + (i % 3), 'elbow-right': 161 } }
  })
const squat = (t: number) => 130 + 40 * Math.cos((2 * Math.PI * t) / 2000)

const c = new AutoReps(['knee', 'hip'])
for (const f of frames(squat, 11)) c.update(f.a, f.t)
assert.equal(c.metric, 'knee-both', 'locks on to the knees')
assert.ok(c.reps >= 5 && c.reps <= 6, `counts every squat, including the first (${c.reps})`)

// A few full reps, then shallow ones: those count as half reps.
const shallow = new AutoReps()
const mixed = (t: number) => (t < 6000 ? squat(t) : 155 + 15 * Math.cos((2 * Math.PI * t) / 2000))
for (const f of frames(mixed, 12)) shallow.update(f.a, f.t)
assert.ok(shallow.partials >= 2, `shallow reps are half reps (${shallow.partials})`)

// Standing still never counts.
const still = new AutoReps()
for (const f of frames(() => 170, 6)) still.update(f.a, f.t)
assert.equal(still.reps, 0)

// Holds: time starts after a moment of stillness and stops when you move away.
const h = new AutoHold()
const pose = { 'knee-left': 170, 'knee-right': 100, 'hip-left': 170, 'hip-right': 120, 'elbow-left': 175, 'elbow-right': 175 }
for (let i = 0; i < 75; i++) h.update(pose, 0.02, 1000 / 15)
assert.ok(h.holdMs > 3500 && h.holdMs < 4100, `held about 4 s (${h.holdMs})`)
for (let i = 0; i < 30; i++) h.update({ ...pose, 'knee-right': 170, 'hip-right': 170 }, 0.6, 1000 / 15)
const after = h.holdMs
h.update({ ...pose, 'knee-right': 170 }, 0.6, 1000 / 15)
assert.equal(h.holdMs, after, 'no time while moving')

// Yoga: a perfect copy of the target matches 100 %, and a bent standing leg in tree pose gets a cue.
const tree = YOGA_TARGETS.vrikshasana
const perfect = { 'knee-left': tree.knee[0], 'knee-right': tree.knee[1], 'hip-left': tree.hip[0], 'hip-right': tree.hip[1],
  'elbow-left': tree.elbow[0], 'elbow-right': tree.elbow[1], 'shoulder-left': tree.shoulder[0], 'shoulder-right': tree.shoulder[1], lean: tree.lean }
assert.equal(compare(perfect, tree)?.match, 100)
assert.equal(compare({ ...perfect, 'knee-right': 120 }, tree)?.cue, 'Straighten your legs')

// Every exercise gets a plan; every yoga pose has a target.
for (const e of LIBRARY) assert.ok(planFor(e).mode, e.id)
for (const e of LIBRARY.filter((x) => x.kind === 'yoga')) assert.ok(planFor(e).target, `${e.id} has target angles`)
assert.equal(planFor(findExercise('plank')!).mode, 'hold')
assert.equal(planFor(findExercise('jumping-jack')!).mode, 'reps')
assert.equal(planFor(findExercise('bicep-curl')!).view, 'front')
console.log('autoCoach: all checks passed')
