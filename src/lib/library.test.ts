// Self-check for the exercise library and programs. Run: npm test
import assert from 'node:assert/strict'
import { EXERCISES } from './exercises.ts'
import { LIBRARY, MUSCLES, PROGRAMS, WORKOUTS, YOGA, findExercise } from './library.ts'

const muscles = new Set(MUSCLES.map((m) => m.id))
assert.equal(new Set(LIBRARY.map((e) => e.id)).size, LIBRARY.length, 'unique ids')
assert.ok(WORKOUTS.length >= 15, 'synopsis: 15+ exercises')
for (const rule of EXERCISES) assert.ok(findExercise(rule.id)?.hasFormCoach, `Vision Coach exercise ${rule.id} is in the library`)
for (const e of LIBRARY) {
  assert.ok(e.steps.length >= 3, `${e.id}: steps`)
  assert.ok(e.safety.length > 0 && e.benefits.length > 0, `${e.id}: safety and benefits`)
  assert.ok((e.rx.reps ?? 0) > 0 !== (e.rx.holdSec ?? 0) > 0, `${e.id}: rx has reps or holdSec`)
  assert.ok(e.met >= 1 && e.met <= 12, `${e.id}: MET`)
  for (const m of [...e.primary, ...e.secondary]) assert.ok(muscles.has(m), `${e.id}: muscle ${m}`)
}
for (const p of PROGRAMS)
  for (const d of p.days) for (const it of d.items) assert.ok(findExercise(it.exerciseId), `${p.id}/${d.label}: ${it.exerciseId}`)
console.log(`library: all checks passed (${WORKOUTS.length} workouts, ${YOGA.length} yoga, ${PROGRAMS.length} programs)`)
