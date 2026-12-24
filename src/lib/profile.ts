// Daily targets from the profile (onboarding). Mifflin-St Jeor BMR × activity, adjusted for the goal.
import type { Profile } from '../types'

const ACTIVITY = { beginner: 1.375, intermediate: 1.55, advanced: 1.725 } as const
const GOAL_KCAL = { lose: -500, gain: 300, strength: 200, maintain: 0 } as const

export function targetsFor(p: Omit<Profile, 'targets'>): Profile['targets'] {
  const sex = p.gender === 'male' ? 5 : p.gender === 'female' ? -161 : -78 // 'other': midpoint
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + sex
  const kcal = Math.max(1200, bmr * ACTIVITY[p.level] + GOAL_KCAL[p.goal]) // never suggest below 1200 kcal
  return {
    calories: Math.round(kcal / 50) * 50,
    waterMl: p.gender === 'female' ? 2200 : p.gender === 'male' ? 3000 : 2600, // drinks, National Academies AI
    steps: 8000, // Paluch et al. 2022
    sleepHours: 8, // AASM: 7+ hours
  }
}

export const KG_PER_LB = 0.45359237
export const CM_PER_IN = 2.54
/** Weight for display in the user's units. */
export const showWeight = (kg: number | undefined, units?: Profile['units']) =>
  kg === undefined ? '--' : units === 'imperial' ? `${Math.round(kg / KG_PER_LB)} lb` : `${Math.round(kg * 10) / 10} kg`

/** Used when someone skips the details step: average adult values and general targets, marked incomplete. */
export function placeholderProfile(): Profile {
  const base = { name: 'Friend', age: 30, gender: 'other' as const, heightCm: 165, weightKg: 65, goal: 'maintain' as const, level: 'beginner' as const, equipment: [], units: 'metric' as const }
  return { ...base, targets: targetsFor(base), incomplete: true }
}
