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

export function get<K extends keyof Data>(key: K): Data[K] {
  const raw = localStorage.getItem(PREFIX + key)
  if (raw === null) return defaults[key]
  try {
    return JSON.parse(raw) as Data[K]
  } catch {
    console.error(`swasthfit: corrupt data for "${key}", using default`)
    return defaults[key]
  }
}

export function set<K extends keyof Data>(key: K, value: Data[K]): void {
  localStorage.setItem(PREFIX + key, JSON.stringify(value)) // throws if storage is full
  window.dispatchEvent(new CustomEvent(EVENT, { detail: key }))
}

type ListKey = 'meals' | 'workouts' | 'sessions'

/** Add or replace (by id) an item in a list. */
export function upsert<K extends ListKey>(key: K, item: Data[K][number]): void {
  const list = get(key) as { id: string }[]
  set(key, [...list.filter((x) => x.id !== item.id), item] as Data[K])
}

export function remove(key: ListKey, id: string): void {
  set(key, (get(key) as { id: string }[]).filter((x) => x.id !== id) as Data[typeof key])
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
  set('logs', [...get('logs').filter((l) => l.date !== date), next])
}

export const newId = () => crypto.randomUUID()

/** Remove all SwasthFit data from this device. */
export function clearAll(): void {
  for (const key of Object.keys(defaults)) {
    localStorage.removeItem(PREFIX + key)
    window.dispatchEvent(new CustomEvent(EVENT, { detail: key }))
  }
}

/** React hook: re-renders when the key changes (this tab or another tab). */
export function useStore<K extends keyof Data>(key: K): Data[K] {
  const snapshot = () => localStorage.getItem(PREFIX + key)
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
