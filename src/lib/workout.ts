// Workout maths shared by the player, planner and progress pages.
import type { WorkoutItem } from '../types'
import { findExercise } from './library.ts'

/** Calories ≈ MET × body weight (kg) × hours (2024 Adult Compendium method). Tends to overestimate; show with ≈. */
export const kcal = (met: number, weightKg: number, sec: number) => met * weightKg * (sec / 3600)

/** Seconds of work in one set: holds use the timer (both sides if per side), reps about 3 s each. */
export function workSec(it: WorkoutItem): number {
  const perSide = findExercise(it.exerciseId)?.rx.perSide ? 2 : 1
  return (it.holdSec ?? (it.reps ?? 0) * 3) * perSide
}

/** Rough total minutes for a list of items, including rests. */
export const estimateMinutes = (items: WorkoutItem[]) =>
  Math.max(1, Math.round(items.reduce((t, it) => t + it.sets * (workSec(it) + it.restSec), 0) / 60))

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
/** Today's weekday in the same Mon–Sun form the planner uses. */
export const todayWeekday = () => WEEKDAYS[(new Date().getDay() + 6) % 7]
