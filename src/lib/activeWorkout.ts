// The workout in progress, saved after every set so a refresh, a crash or the phone killing the app doesn't lose it.
// Kept on this device only (not synced): it is cleared when the workout is saved or abandoned.
import type { Session, WorkoutItem } from '../types'

export interface ActiveWorkout {
  title: string
  items: WorkoutItem[]
  workoutId?: string
  idx: number
  set: number
  startedAt: string
  done: (Session['sets'][number] & { activeSec: number })[]
  /** When it was last saved (ms), so a very old one isn't offered again. */
  savedAt: number
}

const KEY = 'swasthfit:active-workout'
/** Older than this is not offered for resuming (you've obviously moved on). */
const MAX_AGE_MS = 12 * 3600_000

const num = (x: unknown, min = 0) => typeof x === 'number' && Number.isFinite(x) && x >= min

export function loadActive(now = Date.now()): ActiveWorkout | null {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (!a || typeof a.title !== 'string' || !Array.isArray(a.items) || !a.items.length || !Array.isArray(a.done)) return null
    if (!a.items.every((i: WorkoutItem) => typeof i?.exerciseId === 'string' && num(i.sets, 1) && num(i.restSec))) return null
    if (!num(a.idx) || a.idx >= a.items.length || !num(a.set, 1) || !num(a.savedAt) || now - a.savedAt > MAX_AGE_MS) return null
    return a as ActiveWorkout
  } catch {
    return null
  }
}

export function saveActive(a: Omit<ActiveWorkout, 'savedAt'>, now = Date.now()) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...a, savedAt: now })) } catch { /* storage full: resuming is a nice-to-have */ }
}

export function clearActive() {
  try { localStorage.removeItem(KEY) } catch { /* storage disabled */ }
}
