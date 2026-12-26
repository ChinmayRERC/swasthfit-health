// Local-first store (synopsis 5.3): every entry is saved to localStorage first.
// Cloud sync (Supabase) reads from and writes to this same store.
import { useSyncExternalStore } from 'react'
import type { DailyLog, DateKey, Meal, Profile, Session, Workout } from '../types'

export interface Data {
  profile: Profile | null
  meals: Meal[]
  workouts: Workout[]
  sessions: Session[]
  logs: DailyLog[]
}

const defaults: Data = { profile: null, meals: [], workouts: [], sessions: [], logs: [] }
const PREFIX = 'swasthfit:'
const EVENT = 'swasthfit:change'
/** Fired (detail: message) when the browser refuses to save: storage full, or disabled in private mode. */
export const STORAGE_ERROR = 'swasthfit:storage-error'

type Rec = Record<string, unknown>
const isObj = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x)
/** Drops records that can't be used (old or hand-edited data), instead of crashing the page that reads them. */
function clean<K extends keyof Data>(key: K, value: unknown): Data[K] | undefined {
  if (key === 'profile') return (value === null || (isObj(value) && isObj(value.targets)) ? value : undefined) as Data[K] | undefined
  if (!Array.isArray(value)) return undefined
  const idKey = key === 'logs' ? 'date' : 'id'
  return value.filter((x) => isObj(x) && typeof x[idKey] === 'string' && !x.deleted) as Data[K]
}

export function get<K extends keyof Data>(key: K): Data[K] {
  const raw = read(PREFIX + key)
  if (raw === null) return defaults[key]
  try {
    const v = clean(key, JSON.parse(raw))
    if (v !== undefined) return v
  } catch { /* fall through */ }
  console.error(`swasthfit: corrupt data for "${key}", using default`)
  return defaults[key]
}

function read(k: string): string | null {
  try { return localStorage.getItem(k) } catch { return null } // storage disabled (some private modes)
}
function write(k: string, v: string): boolean {
  try {
    localStorage.setItem(k, v)
    return true
  } catch (e) {
    const full = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)
    const msg = full ? 'Your device storage is full, so this was not saved. Export your data from Profile, then free up some space.'
      : 'This browser is not letting SwasthFit save data (private mode?). Changes will be lost when you close the app.'
    console.error('swasthfit: save failed', e)
    window.dispatchEvent(new CustomEvent(STORAGE_ERROR, { detail: msg }))
    return false
  }
}

// ---- change tracking for cloud sync ----
// Every local change stamps the record with a time and marks it dirty until sync uploads it. Deleted list items
// leave a tombstone so the deletion reaches the cloud and other devices instead of the item coming back.
export interface Meta {
  /** Signed-in account this device's data belongs to; undefined for data made before signing in. */
  owner?: string
  stamps: Partial<Record<keyof Data, Record<string, number>>>
  dirty: Partial<Record<keyof Data, string[]>>
  deleted: Partial<Record<keyof Data, Record<string, number>>>
  /** Per table: the newest cloud change time (database clock, µs) this device has downloaded, when it was first seen
   * (this device's clock), and whether the safety overlap below it has been re-read since. Sync then asks only for
   * rows changed since. Missing means "download everything" (first sync, or after a fresh sign-in). */
  pulled?: Partial<Record<keyof Data, { newest: number; seenAt: number; settled?: boolean }>>
}
const META = PREFIX + 'meta'
export function meta(): Meta {
  try {
    const m = JSON.parse(read(META) ?? '{}')
    return { owner: typeof m.owner === 'string' ? m.owner : undefined, stamps: isObj(m.stamps) ? m.stamps : {}, dirty: isObj(m.dirty) ? m.dirty : {}, deleted: isObj(m.deleted) ? m.deleted : {}, pulled: isObj(m.pulled) ? m.pulled : {} }
  } catch { return { stamps: {}, dirty: {}, deleted: {} } }
}
export function saveMeta(m: Meta) { write(META, JSON.stringify(m)) }

function touch(key: keyof Data, id: string, deleted = false, at = Date.now()) {
  const m = meta()
  ;(m.stamps[key] ??= {})[id] = at
  const d = (m.dirty[key] ??= [])
  if (!d.includes(id)) d.push(id)
  if (deleted) (m.deleted[key] ??= {})[id] = at
  else if (m.deleted[key]) delete m.deleted[key]![id]
  forgetOldDeletions(m, at)
  saveMeta(m)
}

/** Deletion records older than 90 days that have already reached the cloud aren't needed on this device any more
 * (the cloud keeps its own copy, so other devices still learn of the deletion). Stops the record growing forever. */
export function forgetOldDeletions(m: Meta, now = Date.now()) {
  const cutoff = now - 90 * 86_400_000
  for (const key of Object.keys(m.deleted) as (keyof Data)[]) {
    for (const [id, when] of Object.entries(m.deleted[key] ?? {})) {
      if (when < cutoff && !m.dirty[key]?.includes(id)) { delete m.deleted[key]![id]; delete m.stamps[key]?.[id] }
    }
  }
}

/** Raw write with no change tracking (used by sync when it applies cloud data). Returns false if not saved. */
export function setQuiet<K extends keyof Data>(key: K, value: Data[K]): boolean {
  const ok = write(PREFIX + key, JSON.stringify(value))
  if (ok) window.dispatchEvent(new CustomEvent(EVENT, { detail: key }))
  return ok
}

/** Save a value. Only the profile is replaced as a whole; lists change through upsert, remove and updateLog. */
export function set<K extends keyof Data>(key: K, value: Data[K]): boolean {
  const ok = setQuiet(key, value)
  if (ok && key === 'profile') touch('profile', 'profile')
  return ok
}

type ListKey = 'meals' | 'workouts' | 'sessions'

/** Add or replace (by id) an item in a list. */
export function upsert<K extends ListKey>(key: K, item: Data[K][number]): boolean {
  const list = get(key) as { id: string }[]
  const ok = setQuiet(key, [...list.filter((x) => x.id !== item.id), item] as Data[K])
  if (ok) touch(key, item.id)
  return ok
}

export function remove(key: ListKey, id: string): boolean {
  const ok = setQuiet(key, (get(key) as { id: string }[]).filter((x) => x.id !== id) as Data[typeof key])
  if (ok) touch(key, id, true)
  return ok
}

/** Local date as 'YYYY-MM-DD' (not UTC, so late-night entries stay on the right day). */
export function today(d = new Date()): DateKey {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export function getLog(date: DateKey = today()): DailyLog {
  return get('logs').find((l) => l.date === date) ?? { date, waterMl: 0, steps: 0, sleepHours: 0 }
}

export function updateLog(patch: Partial<Omit<DailyLog, 'date'>>, date: DateKey = today()): void {
  const next = { ...getLog(date), ...patch }
  if (setQuiet('logs', [...get('logs').filter((l) => l.date !== date), next])) touch('logs', date)
}

export const newId = () => crypto.randomUUID()

/** Remove all SwasthFit data from this device. */
export function clearAll(): void {
  try { localStorage.removeItem(META) } catch { /* storage disabled */ }
  for (const key of Object.keys(defaults)) {
    try { localStorage.removeItem(PREFIX + key) } catch { /* storage disabled */ }
    window.dispatchEvent(new CustomEvent(EVENT, { detail: key }))
  }
}

/** React hook: re-renders when the key changes (this tab or another tab). */
export function useStore<K extends keyof Data>(key: K): Data[K] {
  const snapshot = () => read(PREFIX + key)
  const raw = useSyncExternalStore((cb) => {
    window.addEventListener(EVENT, cb)
    window.addEventListener('storage', cb)
    return () => {
      window.removeEventListener(EVENT, cb)
      window.removeEventListener('storage', cb)
    }
  }, snapshot)
  return raw === null ? defaults[key] : get(key)
}

/**
 * Merge a file made by "Export my data" into this device. Records with the same id (or date, for day logs) are
 * replaced by the file's copy; everything else is kept. Bad records are skipped. Each change is tracked like a
 * normal edit, so it syncs if you're signed in. The profile is replaced only if replaceProfile is true.
 */
export function importData(json: string, replaceProfile = false): { meals: number; workouts: number; sessions: number; logs: number; profile: boolean } {
  let raw: unknown
  try { raw = JSON.parse(json) } catch { throw new Error('This file is not a SwasthFit export (it is not valid JSON).') }
  if (!isObj(raw) || !['meals', 'workouts', 'sessions', 'logs', 'profile'].some((k) => k in raw)) throw new Error('This file is not a SwasthFit export.')
  const out = { meals: 0, workouts: 0, sessions: 0, logs: 0, profile: false }
  for (const key of ['meals', 'workouts', 'sessions'] as const) {
    for (const item of clean(key, raw[key]) ?? []) if (upsert(key, item as never)) out[key]++
  }
  for (const log of clean('logs', raw.logs) ?? []) {
    const { date, ...rest } = log
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) { updateLog(rest, date); out.logs++ }
  }
  const profile = clean('profile', raw.profile)
  // Only a complete profile replaces yours (a broken one would leave the app without targets).
  if (replaceProfile && profile && typeof profile.targets?.calories === 'number' && typeof profile.name === 'string') out.profile = set('profile', profile)
  return out
}

