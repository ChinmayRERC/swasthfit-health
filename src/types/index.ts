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
  /** True when the user skipped the details step: general values until they fill them in. */
  incomplete?: boolean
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

/** Muscle groups used by the library and the Progress body map. */
export type Muscle =
  | 'neck' | 'traps' | 'shoulders' | 'chest' | 'biceps' | 'triceps' | 'forearms' | 'upper-back' | 'lower-back'
  | 'abs' | 'obliques' | 'hip-flexors' | 'glutes' | 'abductors' | 'adductors' | 'quadriceps' | 'hamstrings' | 'calves'

/** Default prescription: reps-based (reps) or timed (holdSec, also used for yoga holds and cardio intervals). */
export interface Rx {
  sets: number
  reps?: number
  holdSec?: number
  restSec: number
  /** Do it on each side (left and right). */
  perSide?: boolean
}

export interface Exercise {
  id: string
  name: string
  kind: 'exercise' | 'yoga'
  category: string
  primary: Muscle[]
  secondary: Muscle[]
  difficulty: Level
  equipment: string[]
  steps: string[]
  tips: string[]
  mistakes: string[]
  /** Who should avoid or modify it. General guidance, not medical advice. */
  safety: string[]
  benefits: string[]
  easier?: string
  harder?: string
  rx: Rx
  /** MET value and its 2024 Adult Compendium code (≈ = closest match). */
  met: number
  metCode: string
  /** True when the AI Vision Coach has form rules for it. */
  hasFormCoach: boolean
  /** Set for exercises loaded live from ExerciseDB; their ids start with 'edb-'. */
  source?: 'exercisedb'
  /** Animated demonstration: ExerciseDB's, or our own for yoga and Basics (public/yoga-poses, public/exercise-poses). */
  gifUrl?: string
}

export type Weekday = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'

/** One exercise inside a planned workout or routine. Use reps or holdSec. */
export interface WorkoutItem {
  exerciseId: string
  sets: number
  reps?: number
  holdSec?: number
  restSec: number
}

export interface Workout {
  id: string
  name: string
  items: WorkoutItem[]
  /** Weekdays this workout is planned on (routine planner). */
  days?: Weekday[]
}

/** A completed workout or vision-coach session. */
export interface Session {
  id: string
  date: DateKey
  startedAt: string
  durationSec: number
  /** manual: logged by hand, without the player or the camera. */
  source: 'player' | 'vision-coach' | 'manual'
  workoutId?: string
  /** For manual logs: what was done, e.g. "Brisk walk" or the routine's name. */
  title?: string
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
