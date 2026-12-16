// Shared data shapes for SwasthFit. Every module codes against these.
// Change only after telling the team: other modules depend on them.

export type Goal = 'lose' | 'gain' | 'strength' | 'maintain'
export type Level = 'beginner' | 'intermediate' | 'advanced'
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'

/** Dates are 'YYYY-MM-DD' strings; timestamps are ISO strings. */
export type DateKey = string

export interface Profile {
  name: string
  age: number
  gender: 'male' | 'female' | 'other'
  heightCm: number
  weightKg: number
  goal: Goal
  level: Level
  equipment: string[]
  units: 'metric' | 'imperial'
  /** Daily targets, calculated at onboarding. */
  targets: { calories: number; waterMl: number; steps: number; sleepHours: number }
}

export interface Meal {
  id: string
  date: DateKey
  time: string
  type: MealType
  name: string
  servingSize: string
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  fiberG: number
  source: 'manual' | 'photo'
  /** 0–1, only for photo recognition. */
  confidence?: number
}

export interface Exercise {
  id: string
  name: string
  kind: 'exercise' | 'yoga'
  muscles: string[]
  difficulty: Level
  equipment: string[]
  instructions: string[]
  tips: string[]
  /** True when the AI Vision Coach has form rules for it. */
  hasFormCoach: boolean
}

/** One exercise inside a planned workout or routine. */
export interface WorkoutItem {
  exerciseId: string
  sets: number
  reps: number
  restSec: number
}

export interface Workout {
  id: string
  name: string
  items: WorkoutItem[]
}

/** A completed workout or vision-coach session. */
export interface Session {
  id: string
  date: DateKey
  startedAt: string
  durationSec: number
  source: 'player' | 'vision-coach'
  workoutId?: string
  sets: { exerciseId: string; reps: number; holdSec?: number; formScore?: number; cues?: string[] }[]
  caloriesBurned: number
}

/** Per-day tracking for the Today dashboard and Progress charts. */
export interface DailyLog {
  date: DateKey
  waterMl: number
  steps: number
  sleepHours: number
  weightKg?: number
}
