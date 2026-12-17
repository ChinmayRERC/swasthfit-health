// Self-check for progress maths. Run: npm test
import assert from 'node:assert/strict'
import { bmi, lastDays, setsPerMuscle, strengthDays, whoMinutes } from './progress.ts'
import { kcal } from './workout.ts'
import type { Session } from '../types'

const s = (date: string, sec: number, met: number, exerciseId: string): Session => ({
  id: date + exerciseId, date, startedAt: '', durationSec: sec, source: 'player',
  sets: [{ exerciseId, reps: 10 }], caloriesBurned: kcal(met, 60, sec),
})
// 30 min moderate + 10 min vigorous = 30 + 2×10 = 50 WHO minutes; 20 min light yoga adds nothing.
assert.equal(whoMinutes([s('2026-12-15', 1800, 3.5, 'squat'), s('2026-12-16', 600, 11, 'burpee'), s('2026-12-17', 1200, 2.3, 'tadasana')], 60), 50)
assert.equal(strengthDays([s('2026-12-15', 600, 3, 'squat'), s('2026-12-15', 600, 3, 'push-up'), s('2026-12-16', 600, 2.3, 'tadasana')]), 1)
const m = setsPerMuscle([s('2026-12-15', 600, 3, 'squat')])
assert.equal(m.quadriceps, 1)
assert.equal(m.hamstrings, 0.5)
assert.deepEqual(bmi(70, 170), { value: 24.2, indian: 'Overweight', who: 'Normal' }) // Indian cut-off 23
assert.equal(bmi(0, 170), null)
const d = lastDays(7, new Date('2026-12-17T10:00'))
assert.equal(d.length, 7)
assert.equal(d.at(-1), '2026-12-17')
assert.equal(d[0], '2026-12-11')
console.log('progress: all checks passed')
