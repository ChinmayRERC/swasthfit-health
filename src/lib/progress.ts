// Progress maths (synopsis 5.8). Pure functions over the local store data, so they can be tested.
// Guidance: WHO 2020 activity guidelines, AASM/SRS sleep consensus, Paluch et al. 2022 (steps),
// National Academies 2004 (water), Misra et al. 2009 Asian Indian BMI cut-offs, ACSM 2026 (weekly sets).
import type { DailyLog, DateKey, Muscle, Profile, Session } from '../types'
import { findExercise } from './library.ts'

export const STEP_GOAL = 8000
export const SLEEP_BAND: [number, number] = [7, 9]
export const WHO_WEEKLY_MIN = 150

/** The last n local dates, oldest first. */
export function lastDays(n: number, end = new Date()): DateKey[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(end)
    d.setDate(d.getDate() - (n - 1 - i))
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  })
}

/** Average MET of a session, back-calculated from its calories (MET × kg × h). */
export const sessionMet = (s: Session, weightKg: number) =>
  s.durationSec > 0 ? s.caloriesBurned / (weightKg * (s.durationSec / 3600)) : 0

/** WHO activity minutes: moderate (3–5.9 MET) count once, vigorous (≥ 6 MET) count double. */
export function whoMinutes(sessions: Session[], weightKg: number): number {
  return Math.round(
    sessions.reduce((t, s) => {
      const met = sessionMet(s, weightKg), min = s.durationSec / 60
      return t + (met >= 6 ? 2 * min : met >= 3 ? min : 0)
    }, 0),
  )
}

const STRENGTH = new Set(['lower body', 'upper body', 'core', 'full body'])
/** Days with at least one muscle-strengthening exercise (WHO: 2+ days a week). */
export const strengthDays = (sessions: Session[]) =>
  new Set(sessions.filter((s) => s.sets.some((x) => STRENGTH.has(findExercise(x.exerciseId)?.category ?? ''))).map((s) => s.date)).size

/** Sets per muscle: 1 for each set where it is a main muscle, 0.5 where it also works. */
export function setsPerMuscle(sessions: Session[]): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {}
  for (const s of sessions)
    for (const set of s.sets) {
      const e = findExercise(set.exerciseId)
      if (!e) continue
      for (const m of e.primary) out[m] = (out[m] ?? 0) + 1
      for (const m of e.secondary) out[m] = (out[m] ?? 0) + 0.5
    }
  return out
}

export interface Bmi { value: number; indian: string; who: string }
/** BMI with the Asian Indian cut-offs (default in India) and the WHO global classes. */
export function bmi(weightKg: number, heightCm: number): Bmi | null {
  if (!weightKg || !heightCm) return null
  const value = Math.round((weightKg / (heightCm / 100) ** 2) * 10) / 10
  const indian = value < 18 ? 'Underweight' : value < 23 ? 'Normal' : value < 25 ? 'Overweight' : 'Obese'
  const who = value < 18.5 ? 'Underweight' : value < 25 ? 'Normal' : value < 30 ? 'Overweight' : 'Obese'
  return { value, indian, who }
}

/** Daily drink goal: profile target, else ≈2.2 L (women) / 3.0 L (men) from drinks (National Academies). */
export const waterGoalMl = (p: Profile | null) => p?.targets?.waterMl || (p?.gender === 'female' ? 2200 : 3000)

/** Latest logged weight, else the profile weight. */
export function latestWeight(logs: DailyLog[], p: Profile | null): number | undefined {
  const w = [...logs].filter((l) => l.weightKg).sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.weightKg
  return w ?? (p?.incomplete ? undefined : p?.weightKg) // skipped details hold a placeholder, not a real weight
}
