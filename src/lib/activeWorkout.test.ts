// Self-check for saving and resuming a workout in progress. Run: npm test
import assert from 'node:assert/strict'

const mem = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) } })
const { loadActive, saveActive, clearActive } = await import('./activeWorkout.ts')

const items = [{ exerciseId: 'squat', sets: 3, reps: 12, restSec: 60 }, { exerciseId: 'plank', sets: 2, holdSec: 30, restSec: 30 }]
const base = { title: 'Legs', items, idx: 1, set: 2, startedAt: '2026-12-25T07:00:00Z', done: [{ exerciseId: 'squat', reps: 12, activeSec: 40 }] }

assert.equal(loadActive(), null, 'nothing saved')
saveActive(base, 1000)
assert.deepEqual(loadActive(2000)?.done.length, 1, 'resumes with finished sets')
assert.equal(loadActive(2000)?.idx, 1)
assert.equal(loadActive(1000 + 13 * 3600_000), null, 'too old to offer')
clearActive()
assert.equal(loadActive(), null, 'cleared after saving or discarding')

// Broken or hand-edited data is ignored, never crashes the Workouts page.
for (const bad of ['{oops', '{"title":"x","items":[],"done":[]}', JSON.stringify({ ...base, idx: 5, savedAt: 1 }), JSON.stringify({ ...base, items: [{ sets: 'x' }], savedAt: 1 })]) {
  mem.set('swasthfit:active-workout', bad)
  assert.equal(loadActive(2), null, bad.slice(0, 30))
}
console.log('activeWorkout: all checks passed')
