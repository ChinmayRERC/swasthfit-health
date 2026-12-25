// Self-check for cloud sync merging, using a fake Supabase. Run: npm test
import assert from 'node:assert/strict'

const mem = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) },
  window: { dispatchEvent: () => true, addEventListener: () => {}, setTimeout, clearTimeout },
  CustomEvent: class {},
})
const store = await import('./store.ts')
const { pullWith, pushWith } = await import('./sync.ts')

/** A fake cloud: one account's tables, keyed by id/date. */
function cloud() {
  const tables = new Map<string, Map<string, { data: Record<string, unknown>; updated_at: string }>>()
  const key = (t: string, r: Record<string, unknown>) => String(t === 'profiles' ? 'p' : t === 'daily_logs' ? r.date : r.id)
  return {
    tables,
    from(t: string) {
      const tab = tables.get(t) ?? new Map()
      tables.set(t, tab)
      return {
        select: async () => ({ data: [...tab.values()], error: null }),
        upsert: async (rows: Record<string, unknown>[]) => {
          for (const r of rows) tab.set(key(t, r), { data: r.data as Record<string, unknown>, updated_at: r.updated_at as string })
          return { error: null }
        },
      }
    },
  }
}
const meal = (id: string, name: string) => ({ id, date: '2026-12-20', time: '08:00', type: 'breakfast', name, servingSize: '1', calories: 100, proteinG: 1, carbsG: 1, fatG: 1, fiberG: 0, source: 'manual' }) as const
const reset = () => mem.clear()
const ids = () => store.get('meals').map((m) => m.id).sort()

// 1. Local items made before sign-in are uploaded; cloud items come down.
reset()
const db = cloud()
await db.from('meals').upsert([{ id: 'c1', data: meal('c1', 'Poha'), updated_at: '2026-12-20T01:00:00Z' }])
store.upsert('meals', meal('l1', 'Idli'))
await pullWith(db)
assert.deepEqual(ids(), ['c1', 'l1'])
await pushWith(db, 'u1', 'meals')
assert.deepEqual([...db.tables.get('meals')!.keys()].sort(), ['c1', 'l1'], 'local item uploaded')
assert.deepEqual(store.meta().dirty.meals, [], 'nothing left to send')

// 2. A deletion travels as a tombstone and removes the item on the other device.
store.remove('meals', 'c1')
await pushWith(db, 'u1', 'meals')
assert.equal(db.tables.get('meals')!.get('c1')!.data.deleted, true, 'tombstone uploaded')
mem.clear() // "another device" that still has c1
mem.set('swasthfit:meals', JSON.stringify([meal('c1', 'Poha')]))
await pullWith(db)
assert.deepEqual(ids(), ['l1'], 'deleted item removed, not resurrected')

// 3. Newer edit wins; an older copy on another device does not overwrite it.
reset()
const db2 = cloud()
await db2.from('meals').upsert([{ id: 'x', data: meal('x', 'New name'), updated_at: '2026-12-21T10:00:00Z' }])
mem.set('swasthfit:meals', JSON.stringify([meal('x', 'Old name')]))
mem.set('swasthfit:meta', JSON.stringify({ stamps: { meals: { x: Date.parse('2026-12-21T09:00:00Z') } }, dirty: { meals: ['x'] }, deleted: {} }))
await pullWith(db2)
assert.equal(store.get('meals')[0].name, 'New name', 'newer cloud edit wins over older unsent local edit')
await pushWith(db2, 'u1', 'meals')
assert.equal(db2.tables.get('meals')!.get('x')!.data.name, 'New name', 'old copy not uploaded')
// …and an unsent local edit newer than the cloud copy is kept and sent.
store.upsert('meals', { ...meal('x', 'Newest'), calories: 50 })
await pullWith(db2)
assert.equal(store.get('meals')[0].name, 'Newest')
await pushWith(db2, 'u1', 'meals')
assert.equal(db2.tables.get('meals')!.get('x')!.data.name, 'Newest')

// 4. Day logs merge by date.
reset()
const db3 = cloud()
await db3.from('daily_logs').upsert([{ date: '2026-12-19', data: { date: '2026-12-19', waterMl: 900, steps: 0, sleepHours: 0 }, updated_at: '2026-12-19T20:00:00Z' }])
store.updateLog({ steps: 4000 }, '2026-12-20')
await pullWith(db3)
await pushWith(db3, 'u1', 'logs')
assert.deepEqual(store.get('logs').map((l) => l.date).sort(), ['2026-12-19', '2026-12-20'])
assert.equal(db3.tables.get('daily_logs')!.size, 2)

// 5. A failed upload keeps the change for the next try.
reset()
const broken = { from: () => ({ select: async () => ({ data: [], error: null }), upsert: async () => ({ error: new Error('network') }) }) }
store.upsert('meals', meal('k', 'Kept'))
await assert.rejects(() => pushWith(broken, 'u1', 'meals'))
assert.deepEqual(store.meta().dirty.meals, ['k'], 'still pending after a failure')

console.log('sync: all checks passed')
