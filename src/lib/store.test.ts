// Self-check for the local store. Run: npm test
import assert from 'node:assert/strict'

const mem = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
  },
  window: { dispatchEvent: () => true },
  CustomEvent: class {},
})
const { get, set, upsert, remove, getLog, updateLog, today } = await import('./store.ts')

assert.deepEqual(get('meals'), [])
const meal = { id: 'm1', date: '2026-12-16', time: '08:00', type: 'breakfast', name: 'Idli', servingSize: '2 pcs',
  calories: 120, proteinG: 4, carbsG: 24, fatG: 1, fiberG: 1, source: 'manual' } as const
upsert('meals', meal)
upsert('meals', { ...meal, calories: 150 })
assert.equal(get('meals').length, 1, 'upsert replaces by id')
assert.equal(get('meals')[0].calories, 150)
remove('meals', 'm1')
assert.deepEqual(get('meals'), [])

updateLog({ waterMl: 500 }, '2026-12-16')
updateLog({ steps: 3000 }, '2026-12-16')
assert.deepEqual(getLog('2026-12-16'), { date: '2026-12-16', waterMl: 500, steps: 3000, sleepHours: 0 })
assert.equal(get('logs').length, 1, 'one log per day')

mem.set('swasthfit:profile', '{broken')
assert.equal(get('profile'), null, 'corrupt data falls back to default')
set('profile', null)

assert.match(today(), /^\d{4}-\d{2}-\d{2}$/)
console.log('store: all checks passed')

// Wrong-shaped data (old versions, hand edits) is cleaned, not crashed on.
mem.set('swasthfit:meals', '{"not":"a list"}')
assert.deepEqual(get('meals'), [], 'non-list replaced by empty list')
mem.set('swasthfit:meals', JSON.stringify([{ id: 'ok', name: 'Dal' }, null, 7, { name: 'no id' }, { id: 'gone', deleted: true }]))
assert.deepEqual(get('meals').map((m) => m.id), ['ok'], 'bad records and deletion markers dropped')
mem.set('swasthfit:profile', '{"name":"x"}')
assert.equal(get('profile'), null, 'profile without targets is not used')
console.log('store: corrupt-shape checks passed')

// Import merges an export file: same id replaced, new ones added, junk skipped, changes tracked for sync.
{
  const { importData, meta } = await import('./store.ts')
  mem.clear()
  upsert('meals', { ...meal, id: 'keep', name: 'Dosa' })
  upsert('meals', { ...meal, id: 'same', name: 'Old' })
  const file = JSON.stringify({ meals: [{ ...meal, id: 'same', name: 'New' }, { ...meal, id: 'fresh' }, 'junk'], logs: [{ date: '2026-12-01', waterMl: 1500, steps: 0, sleepHours: 7 }, { date: 'bad' }], profile: { name: 'x', targets: {} } })
  const r = importData(file)
  assert.deepEqual(r, { meals: 2, workouts: 0, sessions: 0, logs: 1, profile: false })
  assert.deepEqual(get('meals').map((m) => `${m.id}:${m.name}`).sort(), ['fresh:Idli', 'keep:Dosa', 'same:New'])
  assert.equal(getLog('2026-12-01').waterMl, 1500)
  assert.ok(meta().dirty.meals?.includes('fresh'), 'imported records will sync')
  assert.equal(importData(file, true).profile, false, 'a profile without targets never replaces yours')
  assert.throws(() => importData('{nope'), /not valid JSON/)
  assert.throws(() => importData('{"hello":1}'), /not a SwasthFit export/)
  console.log('store: import checks passed')
}

// Old deletion records are forgotten once uploaded; ones not yet uploaded are kept.
{
  const { forgetOldDeletions } = await import('./store.ts')
  const day = 86_400_000, now = 200 * day
  const m = { stamps: { meals: { a: 1, b: 1, c: now } }, dirty: { meals: ['b'] }, deleted: { meals: { a: 1, b: 1, c: now } } }
  forgetOldDeletions(m, now)
  assert.deepEqual(Object.keys(m.deleted.meals).sort(), ['b', 'c'], 'old+uploaded forgotten, pending and recent kept')
  assert.equal(m.stamps.meals.a, undefined)
  console.log('store: old-deletion checks passed')
}
