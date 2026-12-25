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
