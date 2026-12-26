// Self-check for cloud sync merging, using a fake Supabase. Run: npm test
import assert from 'node:assert/strict'

const mem = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) },
  window: { dispatchEvent: () => true, addEventListener: () => {}, setTimeout, clearTimeout },
  CustomEvent: class {},
})
const store = await import('./store.ts')
const { pullWith, pushWith, micros, microsIso } = await import('./sync.ts')

type Row = { data: Record<string, unknown>; updated_at: string; changed_at: string } & Record<string, unknown>
/** A fake cloud: one account's tables, keyed by id/date. Like the real one it stamps changed_at with its own clock
 * (61 s apart by default, so the 30 s overlap re-reads at most one older row) and returns at most 1,000 rows a request. */
function cloud(o: { noChangedAt?: boolean; stepMs?: number } = {}) {
  const tables = new Map<string, Map<string, Row>>()
  let clock = Date.parse('2026-12-26T00:00:00Z')
  const reads: number[] = [] // rows returned by each read, newest last
  const keyCol = (t: string) => (t === 'profiles' ? 'user_id' : t === 'daily_logs' ? 'date' : 'id')
  const key = (t: string, r: Record<string, unknown>) => String(t === 'profiles' ? 'p' : r[keyCol(t)] ?? (r.data as Record<string, unknown>)?.[keyCol(t)])
  const cmp = (c: string, a: unknown, b: unknown) => (c === 'changed_at' ? Date.parse(String(a)) - Date.parse(String(b)) : String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)
  return {
    tables,
    reads,
    from(t: string) {
      const tab = tables.get(t) ?? new Map<string, Row>()
      tables.set(t, tab)
      return {
        select(cols: string) {
          const filters: ((r: Row) => boolean)[] = []
          let by = '', max = Infinity
          const q = {
            gt(c: string, v: string) { filters.push((r) => cmp(c, r[c], v) > 0); return q },
            gte(c: string, v: string) { filters.push((r) => cmp(c, r[c], v) >= 0); return q },
            order(c: string) { by = c; return q },
            limit(n: number) { max = n; return q },
            then(ok: (v: { data: Row[] | null; error: unknown }) => unknown, bad?: (e: unknown) => unknown) {
              if (o.noChangedAt && cols.includes('changed_at')) return Promise.resolve({ data: null, error: { code: '42703', message: 'column changed_at does not exist' } }).then(ok, bad)
              let rows = [...tab.values()].filter((r) => filters.every((f) => f(r)))
              if (by) rows.sort((a, b) => cmp(by, a[by], b[by]))
              rows = rows.slice(0, Math.min(max, 1000))
              reads.push(rows.length)
              return Promise.resolve({ data: rows.map((r) => ({ ...r })), error: null }).then(ok, bad)
            },
          }
          return q
        },
        upsert: async (rows: Record<string, unknown>[]) => {
          for (const r of rows) {
            const k = key(t, r)
            tab.set(k, { [keyCol(t)]: k, data: r.data as Record<string, unknown>, updated_at: r.updated_at as string, changed_at: new Date((clock += o.stepMs ?? 61_000)).toISOString() })
          }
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

// 6. More than 1,000 rows: a new phone gets every meal, read in pages.
reset()
const big = cloud()
const at = (i: number) => new Date(Date.parse('2026-06-01T00:00:00Z') + i * 3_600_000).toISOString()
await big.from('meals').upsert(Array.from({ length: 2500 }, (_, i) => ({ id: `m${String(i).padStart(4, '0')}`, data: meal(`m${String(i).padStart(4, '0')}`, `Meal ${i}`), updated_at: at(i) })))
big.reads.length = 0
await pullWith(big)
assert.equal(store.get('meals').length, 2500, 'every meal arrives, not just the first 1,000')
assert.ok(Math.max(...big.reads) <= 1000, 'no single read asks for more than a page')
assert.deepEqual(store.meta().dirty.meals, [], 'nothing to send back')

// 7. An old phone that already has every meal (and no download record yet, as after this update) re-sends nothing.
const synced = store.get('meals'), syncedMeta = store.meta()
mem.clear()
mem.set('swasthfit:meals', JSON.stringify(synced))
mem.set('swasthfit:meta', JSON.stringify({ stamps: syncedMeta.stamps, dirty: {}, deleted: {} }))
await pullWith(big)
assert.deepEqual(store.meta().dirty.meals, [], 'no meal marked to upload again')

// 8. Later opens download only what changed, including an edit made offline on another phone and uploaded later
//    with its earlier time.
big.reads.length = 0
await pullWith(big)
const quiet = big.reads.reduce((a, b) => a + b, 0)
assert.ok(quiet <= 4, `an open with no changes reads almost nothing (read ${quiet} rows)`)
await big.from('meals').upsert([
  { id: 'new1', data: meal('new1', 'Dosa'), updated_at: new Date().toISOString() },
  { id: 'm0005', data: meal('m0005', 'Edited offline'), updated_at: at(5000) }, // newer than our copy, uploaded late
])
big.reads.length = 0
await pullWith(big)
assert.ok(big.reads.reduce((a, b) => a + b, 0) <= 8, 'only the changed rows are downloaded')
assert.equal(store.get('meals').length, 2501, 'the new meal arrives')
assert.equal(store.get('meals').find((x) => x.id === 'm0005')!.name, 'Edited offline', 'the late offline edit arrives')

// 9. On a changes-only read, a record this device never sent or received (no stamp) still goes up; synced ones don't.
mem.set('swasthfit:meals', JSON.stringify([...store.get('meals'), meal('orphan', 'From an old version')]))
await pullWith(big)
assert.deepEqual(store.meta().dirty.meals, ['orphan'])

// 10. An edit made while a download is running keeps its change record (it would be lost if overwritten).
const pending = pullWith(big)
store.upsert('meals', meal('mid', 'Saved during sync'))
await pending
assert.ok(store.meta().dirty.meals!.includes('mid'), 'edit during the download is still waiting to upload')

// 11. Rows saved in one burst (all within a second, as when a phone first uploads its data) are re-read once for
//     safety, then not again: later opens read only the newest row.
reset()
const burst = cloud({ stepMs: 2 })
await burst.from('meals').upsert(Array.from({ length: 1200 }, (_, i) => ({ id: `b${String(i).padStart(4, '0')}`, data: meal(`b${String(i).padStart(4, '0')}`, `Burst ${i}`), updated_at: at(i) })))
const realNow = Date.now
let later = 0
Date.now = () => realNow() + later
const rowsPerOpen: number[] = []
for (let open = 0; open < 4; open++) {
  burst.reads.length = 0
  await pullWith(burst)
  rowsPerOpen.push(burst.reads.reduce((a, b) => a + b, 0))
  later += 120_000 // the next open is two minutes later
}
Date.now = realNow
assert.equal(store.get('meals').length, 1200)
assert.deepEqual(rowsPerOpen.map((n) => (n > 5 ? 'many' : 'few')), ['many', 'many', 'few', 'few'], `rows read per open: ${rowsPerOpen}`)

// 12. Database times keep their microseconds, both ways.
assert.equal(micros('2026-12-26T10:00:00.123456+00:00') - micros('2026-12-26T10:00:00.123455+00:00'), 1)
assert.equal(micros('2026-12-26T10:00:00.5+00:00'), Date.parse('2026-12-26T10:00:00.5Z') * 1000)
assert.equal(microsIso(micros('2026-12-26T10:00:00.123456+00:00')), '2026-12-26T10:00:00.123456Z')

// 13. A database without changed_at yet (migration not applied) still syncs everything, in pages. Last: it switches
//     the module to full reads for the rest of this run.
reset()
const old = cloud({ noChangedAt: true })
await old.from('meals').upsert(Array.from({ length: 1500 }, (_, i) => ({ id: `o${String(i).padStart(4, '0')}`, data: meal(`o${String(i).padStart(4, '0')}`, `Old ${i}`), updated_at: at(i) })))
await pullWith(old)
assert.equal(store.get('meals').length, 1500)
assert.equal(store.meta().pulled?.meals, undefined, 'no download record without the database clock')

console.log('sync: all checks passed')
