// Cloud sync (synopsis 5.3): the browser store stays the primary copy; Supabase keeps a copy per account.
// RLS limits each user to their own rows.
//
// Conflict policy (per record, not per device):
// - Every local change stamps the record (store.ts) and marks it dirty until it is uploaded.
// - Uploads send only dirty records, with their own change time as updated_at, so an old copy on another device
//   never overwrites a newer edit it did not make.
// - Downloads keep whichever copy of a record changed last. A local edit not uploaded yet wins over an older
//   cloud copy and loses to a newer one.
// - Deleting a list item or day log uploads a tombstone ({ id, deleted: true }) so the deletion reaches other
//   devices; records are never removed from the cloud just because one device doesn't have them.
// - Data on this device that belongs to a different account is cleared before another account's data comes in.
//
// Downloads (stress test, tools/stress/README.md):
// - The REST API returns at most 1,000 rows per request, so tables are read in pages.
// - After the first full read, a device asks only for rows the database changed since its last pull (changed_at,
//   stamped by the database, not the device), so opening the app doesn't download a person's whole history again.
import { supabase } from './supabase.ts'
import { clearAll, get, meta, saveMeta, setQuiet, type Data, type Meta } from './store.ts'

type Key = keyof Data
type ListKey = Exclude<Key, 'profile'>
const TABLE: Record<Key, string> = { profile: 'profiles', meals: 'meals', workouts: 'workouts', sessions: 'sessions', logs: 'daily_logs' }
const COL: Record<Key, string> = { profile: 'user_id', meals: 'id', workouts: 'id', sessions: 'id', logs: 'date' }
const KEYS: Key[] = ['profile', 'meals', 'workouts', 'sessions', 'logs']
const PAGE = 1000 // the most rows the REST API returns for one request
// A save that was still in progress during a pull can land with a change time just below the newest row that pull
// saw. So after new changes, the next pull re-reads the last 30 s below the newest (the database cancels a save
// that runs over 8 s: Supabase's statement timeout for signed-in users).
// Once a later pull has done that, at least 30 s after the newest was seen, nothing can still land below it.
const OVERLAP_MS = 30_000

type Row = { data: unknown; updated_at: string; changed_at?: string } & Record<string, unknown>
type Result = { data: Row[] | null; error: unknown }
interface Query extends PromiseLike<Result> {
  gt(col: string, value: string): Query
  gte(col: string, value: string): Query
  order(col: string): Query
  limit(n: number): Query
}
/** The parts of the Supabase client sync uses, so tests can pass a fake. */
export interface Db {
  from(table: string): {
    select(cols: string): Query
    upsert(rows: Record<string, unknown>[]): PromiseLike<{ error: unknown }>
  }
}

export type SyncState = 'off' | 'syncing' | 'synced' | 'offline' | 'error'
let state: SyncState = 'off'
let stateMsg = ''
const listeners = new Set<() => void>()
function setState(s: SyncState, msg = '') {
  state = s
  stateMsg = msg
  listeners.forEach((f) => f())
}
export const syncState = () => ({ state, message: stateMsg })
export function onSyncState(f: () => void) { listeners.add(f); return () => { listeners.delete(f) } }

const idOf = (key: Key, x: Record<string, unknown>) => String(key === 'profile' ? 'profile' : x[COL[key]])
const ts = (iso: unknown) => Date.parse(String(iso ?? '')) || 0
/** A database time in microseconds: the database stamps rows that close together, so milliseconds aren't enough. */
export function micros(iso: unknown): number {
  const s = String(iso ?? ''), ms = Date.parse(s)
  if (!ms) return 0
  const frac = s.match(/\.(\d+)/)?.[1] ?? ''
  return ms * 1000 + Number(frac.slice(3, 6).padEnd(3, '0'))
}
/** Microseconds back to a time the database reads exactly. */
export const microsIso = (us: number) => new Date(Math.floor(us / 1000)).toISOString().replace('Z', String(us % 1000).padStart(3, '0') + 'Z')

/** True once we learn the database has no changed_at column yet (its migration not applied): then every pull is a
 * full read, in pages, as before. */
let noChangedAt = false
const missingColumn = (e: unknown) => {
  const { code, message } = (e ?? {}) as { code?: string; message?: string }
  return code === '42703' || /changed_at/.test(message ?? '')
}

/** Reads a table: every row (in pages, by key) when `since` is undefined, else only rows changed at or after it. */
async function readRows(db: Db, key: ListKey, since?: string): Promise<{ rows: Row[]; full: boolean }> {
  const col = COL[key]
  const changesOnly = since !== undefined && !noChangedAt
  const rows: Row[] = []
  let cursor = changesOnly ? since : undefined
  for (;;) {
    let q = db.from(TABLE[key]).select(`${col}, data, updated_at${noChangedAt ? '' : ', changed_at'}`)
    if (changesOnly) q = q.gte('changed_at', cursor!).order('changed_at')
    else q = (cursor === undefined ? q : q.gt(col, cursor)).order(col)
    const { data, error } = await q.limit(PAGE)
    if (error) {
      if (!noChangedAt && missingColumn(error)) { noChangedAt = true; return readRows(db, key) }
      throw error
    }
    const page = data ?? []
    rows.push(...page)
    if (page.length < PAGE) return { rows, full: !changesOnly }
    const next = String(page[page.length - 1][changesOnly ? 'changed_at' : col])
    if (next === cursor) return readRows(db, key) // a whole page with one change time (never seen): read everything
    cursor = next
  }
}

/** Merge the cloud copy into this device (see the conflict policy above). */
export async function pullWith(db: Db) {
  for (const key of KEYS) {
    if (key === 'profile') {
      const { data, error } = await db.from(TABLE.profile).select('data, updated_at').limit(1)
      if (error) throw error
      const row = data?.[0]
      if (!row) continue
      // Merge only after the download, with fresh change records, so an edit made meanwhile isn't overwritten.
      const m = meta(), stamps = (m.stamps.profile ??= {})
      const local = get('profile')
      if (!local || local.incomplete || ts(row.updated_at) > (stamps.profile ?? 0)) {
        if (setQuiet('profile', row.data as Data['profile'])) { stamps.profile = ts(row.updated_at); m.dirty.profile = [] }
      }
      saveMeta(m)
      continue
    }

    const w = meta().pulled?.[key]
    const since = typeof w?.newest === 'number' ? microsIso(w.settled ? w.newest : w.newest - OVERLAP_MS * 1000) : undefined
    const startedAt = Date.now()
    const { rows, full } = await readRows(db, key, since)
    const readAt = Date.now()

    // From here on there is no waiting, so no local edit can land between reading and saving the change records.
    const m: Meta = meta()
    const stamps = (m.stamps[key] ??= {})
    const dirty = new Set(m.dirty[key] ?? [])
    const local = new Map((get(key) as unknown as Record<string, unknown>[]).map((x) => [idOf(key, x), x] as const))
    let changed = false
    let newest = 0
    for (const row of rows) {
      newest = Math.max(newest, micros(row.changed_at))
      const rec = row.data as Record<string, unknown>
      if (!rec || typeof rec !== 'object') continue
      const id = idOf(key, rec), cloudAt = ts(row.updated_at)
      if (cloudAt <= (stamps[id] ?? 0)) continue // this device has the same or a newer copy
      if (rec.deleted) { if (local.delete(id)) changed = true }
      else { local.set(id, rec); changed = true }
      stamps[id] = cloudAt
      dirty.delete(id)
      if (m.deleted[key]) delete m.deleted[key]![id]
    }
    // Records only this device has (made before signing in, or offline) go up, never get dropped. A full read
    // shows which ones the cloud lacks. A read of changes only can't, but every local edit is stamped and kept
    // dirty until sent, so a record with no stamp at all is one this device has never sent or received.
    const inCloud = full ? new Set(rows.map((r) => idOf(key, r.data as Record<string, unknown>))) : null
    for (const id of local.keys()) {
      if (inCloud ? !inCloud.has(id) : stamps[id] === undefined) { dirty.add(id); stamps[id] ??= Date.now() }
    }
    m.dirty[key] = [...dirty]
    if (!noChangedAt) {
      const prev = m.pulled?.[key]
      if (newest > (prev?.newest ?? 0)) (m.pulled ??= {})[key] = { newest, seenAt: readAt }
      else if (prev && !prev.settled && startedAt - prev.seenAt > OVERLAP_MS) prev.settled = true
    }
    if (changed) setQuiet(key, [...local.values()] as never)
    saveMeta(m)
  }
}

/** Upload this device's unsent changes for one key. Returns true when nothing is left to send. */
export async function pushWith(db: Db, uid: string, key: Key) {
  const m = meta()
  const ids = [...(m.dirty[key] ?? [])]
  if (!ids.length) return true
  const list = (key === 'profile' ? [get('profile')].filter(Boolean) : get(key)) as unknown as Record<string, unknown>[]
  const items = new Map(list.map((x) => [idOf(key, x), x] as const))
  const rows = ids.map((id): Record<string, unknown> | null => {
    const at = new Date(m.stamps[key]?.[id] ?? Date.now()).toISOString()
    const item = items.get(id)
    if (key === 'profile') return item ? { user_id: uid, data: item, updated_at: at } : null
    const data = item ?? (m.deleted[key]?.[id] ? { [COL[key]]: id, deleted: true } : null)
    return data ? { user_id: uid, [COL[key]]: id, data, updated_at: at } : null
  }).filter((r): r is Record<string, unknown> => r !== null)
  if (rows.length) {
    const { error } = await db.from(TABLE[key]).upsert(rows)
    if (error) throw error
  }
  // Clear only what was sent; an edit made while uploading stays dirty for the next round.
  const after = meta()
  after.dirty[key] = (after.dirty[key] ?? []).filter((id) => !ids.includes(id) || after.stamps[key]?.[id] !== m.stamps[key]?.[id])
  saveMeta(after)
  return after.dirty[key]!.length === 0
}

// ---- running sync in the app ----
let userId: string | null = null
let timer = 0
let retries = 0
let lastPull = 0
let running: Promise<void> | null = null

/** Upload everything pending now; retries with growing waits (2 s … 60 s) when it fails. */
export function flushSync(): Promise<void> {
  if (!supabase || !userId) return Promise.resolve()
  clearTimeout(timer)
  const db = supabase as unknown as Db, uid = userId
  running = (running ?? Promise.resolve()).then(async () => {
    if (!navigator.onLine) return setState('offline', 'Offline: changes are saved here and will sync when you are back online.')
    setState('syncing')
    try {
      for (const k of KEYS) await pushWith(db, uid, k)
      retries = 0
      setState('synced')
    } catch (e) {
      console.error('swasthfit sync: upload failed', e)
      retries++
      setState('error', 'Could not sync. Your changes are saved on this device; trying again shortly.')
      if (retries <= 8) timer = window.setTimeout(flushSync, Math.min(60000, 2000 * 2 ** (retries - 1)))
    }
  })
  return running
}

async function pullNow() {
  if (!supabase || !userId) return
  lastPull = Date.now()
  setState('syncing')
  try {
    await pullWith(supabase as unknown as Db)
    await flushSync()
  } catch (e) {
    console.error('swasthfit sync: download failed', e)
    setState('error', 'Could not download your cloud data. Your changes are saved on this device.')
  }
}

/** Sign out after uploading pending changes, so nothing made on this device is lost. */
export async function signOut() {
  await flushSync().catch(() => {})
  await supabase?.auth.signOut()
}

/** Start syncing. Call once at app start. */
export function startSync() {
  if (!supabase) return
  supabase.auth.onAuthStateChange((event, session) => {
    const was = userId
    userId = session?.user.id ?? null
    if (!userId) {
      clearTimeout(timer)
      // After signing out, the next sign-in reads everything once and sends what the cloud lacks (as after
      // "Delete my cloud data"), instead of only asking for changes.
      if (was || event === 'SIGNED_OUT') { const m = meta(); m.pulled = {}; saveMeta(m) }
      return setState('off')
    }
    if (userId === was || (event !== 'SIGNED_IN' && event !== 'INITIAL_SESSION')) return
    const m: Meta = meta()
    // This device holds another account's data: clear it so it isn't merged into this account.
    if (m.owner && m.owner !== userId) clearAll()
    const fresh = meta()
    if (fresh.owner !== userId) fresh.pulled = {} // new to this device: read everything once
    fresh.owner = userId
    saveMeta(fresh)
    void pullNow()
  })
  window.addEventListener('swasthfit:change', () => {
    if (!userId) return
    clearTimeout(timer)
    timer = window.setTimeout(flushSync, 1500) // batch quick edits into one upload
  })
  window.addEventListener('online', () => { retries = 0; void flushSync() })
  // Pick up changes made on other devices when the app comes back to the front.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && userId && Date.now() - lastPull > 60000) void pullNow()
  })
}
