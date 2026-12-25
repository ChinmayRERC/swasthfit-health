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
import { supabase } from './supabase.ts'
import { clearAll, get, meta, saveMeta, setQuiet, type Data, type Meta } from './store.ts'

type Key = keyof Data
const TABLE: Record<Key, string> = { profile: 'profiles', meals: 'meals', workouts: 'workouts', sessions: 'sessions', logs: 'daily_logs' }
const COL: Record<Key, string> = { profile: 'user_id', meals: 'id', workouts: 'id', sessions: 'id', logs: 'date' }
const KEYS: Key[] = ['profile', 'meals', 'workouts', 'sessions', 'logs']

/** The parts of the Supabase client sync uses, so tests can pass a fake. */
export interface Db {
  from(table: string): {
    select(cols: string): PromiseLike<{ data: { data: unknown; updated_at: string }[] | null; error: unknown }>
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
const ts = (iso: string) => Date.parse(iso) || 0

/** Merge the cloud copy into this device (see the conflict policy above). */
export async function pullWith(db: Db) {
  const m = meta()
  for (const key of KEYS) {
    const { data, error } = await db.from(TABLE[key]).select('data, updated_at')
    if (error) throw error
    const stamps = (m.stamps[key] ??= {})
    const dirty = new Set(m.dirty[key] ?? [])

    if (key === 'profile') {
      const row = data?.[0]
      if (!row) continue
      const local = get('profile')
      if (!local || local.incomplete || ts(row.updated_at) > (stamps.profile ?? 0)) {
        if (setQuiet('profile', row.data as Data['profile'])) { stamps.profile = ts(row.updated_at); m.dirty.profile = [] }
      }
      continue
    }

    const local = new Map((get(key) as unknown as Record<string, unknown>[]).map((x) => [idOf(key, x), x] as const))
    let changed = false
    for (const row of data ?? []) {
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
    // Records only this device has (made before signing in, or offline) go up, never get dropped.
    const inCloud = new Set((data ?? []).map((r) => idOf(key, r.data as Record<string, unknown>)))
    for (const id of local.keys()) if (!inCloud.has(id)) { dirty.add(id); stamps[id] ??= Date.now() }
    m.dirty[key] = [...dirty]
    if (changed) setQuiet(key, [...local.values()] as never)
  }
  saveMeta(m)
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
    if (!userId) { clearTimeout(timer); return setState('off') }
    if (userId === was || (event !== 'SIGNED_IN' && event !== 'INITIAL_SESSION')) return
    const m: Meta = meta()
    // This device holds another account's data: clear it so it isn't merged into this account.
    if (m.owner && m.owner !== userId) clearAll()
    const fresh = meta()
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
