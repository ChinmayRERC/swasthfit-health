// Self-check for the AI week planner's catalogue and answer cleaning. Run: npm test
import assert from 'node:assert/strict'
import { catalogue, hasKit, toPlan } from './aiPlan.ts'
import { findExercise } from './library.ts'

const ids = (lines: string[]) => new Set(lines.map((l) => l.split('|')[0]))

// Kit: dumbbell exercises need dumbbells (or a band where either works); home kit is assumed.
const bare = ids(catalogue({ level: 'advanced', kit: [] }))
assert.ok(!bare.has('dumbbell-row'), 'dumbbell row needs a dumbbell')
assert.ok(bare.has('bicep-curl'), 'curls work with water bottles')
assert.ok(bare.has('sumo-squat') && bare.has('calf-raise'), 'optional kit and a wall are fine')
assert.ok(!bare.has('shoulder-press'), 'shoulder press needs dumbbells or a band')
assert.ok(hasKit(findExercise('shoulder-press')!, ['band']), 'a band is enough for the press')
assert.ok(ids(catalogue({ level: 'advanced', kit: ['dumbbells'] })).has('dumbbell-row'))

// Level: beginners only get beginner moves; advanced get everything.
const beg = catalogue({ level: 'beginner', kit: ['dumbbells', 'band'] })
for (const l of beg) assert.equal(l.split('|')[4], 'beginner', l)
assert.ok(bare.size > beg.length && beg.length > 40, `sizes ${bare.size} ${beg.length}`)
assert.ok(beg.every((l) => l.length < 140) && beg.join('\n').length < 12000, 'catalogue stays small')

// Cleaning the answer: unknown ids, bad numbers, duplicate days and empty days.
const allowed = ids(catalogue({ level: 'beginner', kit: [] }))
const plan = toPlan({
  title: 'Gentle start', summary: 'Three easy days.', tips: ['Walk daily', '', 'Drink water', 'x', 'y'],
  days: [
    { day: 'Wednesday', name: 'Yoga', items: [{ id: 'vrikshasana', sets: 2, holdSec: 9999, restSec: 15 }, { id: 'not-real', sets: 3, reps: 10 }] },
    { day: 'Mon', name: 'Legs', items: [{ id: 'squat', sets: 99, reps: '12', restSec: -5 }, { id: 'dumbbell-row', sets: 3, reps: 10 }] },
    { day: 'Mon', name: 'Again', items: [{ id: 'squat', sets: 1, reps: 5 }] },
    { day: 'Tue', note: '20-minute walk', items: [] },
    { day: 'Funday', items: [{ id: 'squat' }] },
  ],
}, allowed)
assert.ok(plan)
assert.deepEqual(plan.days.map((d) => d.day), ['Mon', 'Wed'], 'sorted, one per day, unknown day dropped')
assert.deepEqual(plan.days[0].items, [{ exerciseId: 'squat', sets: 6, reps: 12, restSec: 0 }], 'clamped; row not allowed for beginners without kit')
assert.equal(plan.days[1].items.length, 1)
assert.equal(plan.days[1].items[0].holdSec, 600)
assert.equal(plan.rest.Tue, '20-minute walk')
assert.deepEqual(plan.tips, ['Walk daily', 'Drink water', 'x'])
assert.equal(toPlan({ days: [{ day: 'Mon', items: [{ id: 'nope' }] }] }, allowed), null, 'no usable day')
assert.equal(toPlan('garbage', allowed), null)

console.log('aiPlan: all checks passed')
