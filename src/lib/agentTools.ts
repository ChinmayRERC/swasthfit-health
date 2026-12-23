// The SwasthFit agent's tools: everything the Gemini Live coach can do inside the app, and nothing outside it.
// Direct tools work on the local store (meals, daily logs, profile, routines, progress); navigation tools open pages;
// control tools drive the live workout player and Vision Coach; read_screen / tap / type_text / scroll reach
// anything else on screen (screen.ts). Risky changes need `confirmed: true`, set only after the user says yes.
import type { FunctionCall, FunctionDeclaration } from '@google/genai'
import { searchExercises } from './exercisedb'
import { findExercise, LIBRARY, PROGRAMS } from './library'
import { targetsFor } from './profile'
import { lastDays, latestWeight } from './progress'
import { readScreen, scroll, tap, typeInto } from './screen'
import { get, getLog, newId, remove, set, today, updateLog, upsert } from './store'
import type { Goal, Level, Meal, MealType, Weekday } from '../types'

export const PAGES: Record<string, string> = {
  today: '/', food: '/food', meal_history: '/meals', workouts: '/workouts', yoga: '/yoga', routines: '/routines',
  vision_coach: '/vision-coach', coach_chat: '/coach', progress: '/progress', profile: '/profile',
  privacy_policy: '/privacy', medical_disclaimer: '/disclaimer',
}

// ---------- live controls registered by on-screen components ----------

/** The guided workout player registers these while it is open. */
export interface WorkoutControls { status(): Record<string, unknown>; doneSet(): void; skip(): void; finish(): void; exit(): void }
/** Vision Coach registers these while its camera runs. */
export interface FormControls { status(): Record<string, unknown>; stop(): void }

let workout: WorkoutControls | null = null
let form: FormControls | null = null
export const setWorkoutControls = (c: WorkoutControls | null) => { workout = c }
export const setFormControls = (c: FormControls | null) => { form = c }

/** The layout registers React Router's navigate here so the coach can open pages. */
let go: (path: string) => void = (path) => { location.assign(path) }
export const setNavigator = (fn: (path: string) => void) => { go = fn }

/** Set by voice.ts so end_conversation can stop the session without an import cycle. */
let endSession = () => {}
export const setEndSession = (fn: () => void) => { endSession = fn }

// ---------- declarations ----------

const S = 'STRING', N = 'NUMBER', B = 'BOOLEAN'
const DATE = { type: S, description: 'YYYY-MM-DD; default today' }
const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack']
const NUTRITION = { calories: { type: N }, proteinG: { type: N }, carbsG: { type: N }, fatG: { type: N }, fiberG: { type: N } }

export const TOOLS: FunctionDeclaration[] = [
  // food
  {
    name: 'log_meal',
    description: 'Log food the user says they ate. Estimate portion and nutrition for Indian or global food yourself. Say what you logged.',
    parameters: {
      type: 'OBJECT', required: ['name', 'servingSize', 'calories', 'proteinG', 'carbsG', 'fatG'],
      properties: {
        name: { type: S, description: 'Dish name, e.g. "Masala dosa"' },
        servingSize: { type: S, description: 'e.g. "2 idli" or "1 bowl (250 g)"' },
        mealType: { type: S, enum: MEAL_TYPES, description: 'Guess from the time of day if not said' },
        ...NUTRITION,
      },
    },
  },
  {
    name: 'list_meals',
    description: 'List the meals logged on a day, with ids for edit_meal and delete_meal.',
    parameters: { type: 'OBJECT', properties: { date: DATE } },
  },
  {
    name: 'edit_meal',
    description: 'Change a logged meal (name, portion, meal type or nutrition). Get the id from list_meals. Only pass what changes.',
    parameters: {
      type: 'OBJECT', required: ['id'],
      properties: { id: { type: S }, name: { type: S }, servingSize: { type: S }, mealType: { type: S, enum: MEAL_TYPES }, ...NUTRITION },
    },
  },
  {
    name: 'delete_meal',
    description: 'Delete a logged meal. Ask the user first; pass confirmed: true only after they say yes.',
    parameters: { type: 'OBJECT', required: ['id'], properties: { id: { type: S }, confirmed: { type: B } } },
  },
  {
    name: 'log_food_photo',
    description: 'Open the Food logger so the user can take a photo of their meal for an AI calorie estimate.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  // daily log, profile, progress
  {
    name: 'update_daily_log',
    description: "Update today's log. Only include what the user told you.",
    parameters: {
      type: 'OBJECT',
      properties: {
        addWaterMl: { type: N, description: 'Water to ADD to today, in ml (1 glass ≈ 250 ml)' },
        sleepHours: { type: N, description: "Last night's sleep in hours" },
        steps: { type: N, description: 'Total steps today' },
        weightKg: { type: N, description: 'Body weight today in kg' },
      },
    },
  },
  {
    name: 'get_today_summary',
    description: "Get today's meals, calories, macros, water, sleep and steps against the user's targets.",
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'get_daily_log',
    description: 'Get water, steps, sleep, weight and food totals for any past day.',
    parameters: { type: 'OBJECT', properties: { date: DATE } },
  },
  {
    name: 'get_progress',
    description: 'Trends over recent days: calories, water, steps, sleep, weight change, workouts, active minutes and workout streak.',
    parameters: { type: 'OBJECT', properties: { days: { type: N, description: 'How many days back, 1–90 (default 7)' } } },
  },
  {
    name: 'get_profile',
    description: "Get the user's profile and daily targets (calories, water, steps, sleep).",
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'update_profile',
    description: 'Change profile details or daily targets. Say the change back and ask first; pass confirmed: true after the user agrees. Changing weight, height, age, goal or level recalculates targets unless targets are given.',
    parameters: {
      type: 'OBJECT',
      properties: {
        name: { type: S }, age: { type: N }, heightCm: { type: N }, weightKg: { type: N },
        goal: { type: S, enum: ['lose', 'gain', 'strength', 'maintain'] },
        level: { type: S, enum: ['beginner', 'intermediate', 'advanced'], description: 'Activity level' },
        caloriesTarget: { type: N }, waterMlTarget: { type: N }, stepsTarget: { type: N }, sleepHoursTarget: { type: N },
        confirmed: { type: B },
      },
    },
  },
  // navigation
  {
    name: 'open_page',
    description: 'Open a screen in the app when the user asks to see or go somewhere.',
    parameters: { type: 'OBJECT', required: ['page'], properties: { page: { type: S, enum: Object.keys(PAGES) } } },
  },
  {
    name: 'go_back',
    description: 'Go back to the previous screen.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  // workouts
  {
    name: 'find_in_library',
    description: "Search exercises (the app's own, which have form checks and programs, plus 1,500 more under moreExercises), yoga poses, ready-made programs and the user's saved routines by name, muscle, equipment or goal. Returns ids for open_exercise, start_workout and create_routine.",
    parameters: {
      type: 'OBJECT', required: ['query'],
      properties: { query: { type: S, description: 'e.g. "push up", "abs", "dumbbell", "surya namaskar", "beginner program"' } },
    },
  },
  {
    name: 'open_exercise',
    description: 'Open the detail page (steps, tips, safety) of an exercise or yoga pose. Get the id from find_in_library.',
    parameters: { type: 'OBJECT', required: ['id'], properties: { id: { type: S } } },
  },
  {
    name: 'start_workout',
    description: "Start the guided timer player for one exercise, a day of a ready-made program, or one of the user's saved routines. Get ids from find_in_library.",
    parameters: {
      type: 'OBJECT', required: ['type', 'id'],
      properties: {
        type: { type: S, enum: ['exercise', 'program', 'my_routine'] },
        id: { type: S },
        day: { type: N, description: 'Program day number, starting at 1 (default 1)' },
      },
    },
  },
  {
    name: 'workout_control',
    description: 'Control the guided workout that is running: status (current exercise, set, time left), done_set (finish this set), skip (skip rest or move on), finish (end and save), exit (leave without saving; ask first).',
    parameters: { type: 'OBJECT', required: ['action'], properties: { action: { type: S, enum: ['status', 'done_set', 'skip', 'finish', 'exit'] }, confirmed: { type: B } } },
  },
  {
    name: 'create_routine',
    description: 'Save a new routine from exercise ids (from find_in_library), optionally planned on weekdays. Uses each exercise\'s default sets and reps.',
    parameters: {
      type: 'OBJECT', required: ['name', 'exerciseIds'],
      properties: {
        name: { type: S },
        exerciseIds: { type: 'ARRAY', items: { type: S } },
        days: { type: 'ARRAY', items: { type: S, enum: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] } },
      },
    },
  },
  // vision coach
  {
    name: 'start_form_check',
    description: 'Open the camera coach for any exercise or yoga pose (any id from find_in_library) and start the camera. It counts reps or times holds and gives form cues; you can watch and coach live. Tell the user to prop the phone 2–3 m away with the whole body in view.',
    parameters: { type: 'OBJECT', required: ['exercise'], properties: { exercise: { type: S, description: 'Exercise id, e.g. squat, vrikshasana or edb-…' } } },
  },
  {
    name: 'form_check_control',
    description: 'The running camera form check: status (reps, half reps, hold time, current cue) or stop (end and save).',
    parameters: { type: 'OBJECT', required: ['action'], properties: { action: { type: S, enum: ['status', 'stop'] } } },
  },
  // any screen
  {
    name: 'read_screen',
    description: 'See what is on the screen now: page, headings, text, alerts and every button, link, tab, text box and dropdown, numbered. Use it for anything no other tool covers.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'tap',
    description: 'Tap a button, link, tab, checkbox or expander on the screen, by its number from read_screen or by its name. Taps that delete or sign out need the user to say yes first; then pass confirmed: true.',
    parameters: {
      type: 'OBJECT',
      properties: { index: { type: N }, name: { type: S, description: 'Visible name, e.g. "Start camera" or "Save"' }, confirmed: { type: B } },
    },
  },
  {
    name: 'type_text',
    description: 'Type into a text box, or choose an option in a dropdown, by its number from read_screen or its name. Replaces what is there.',
    parameters: {
      type: 'OBJECT', required: ['text'],
      properties: { index: { type: N }, name: { type: S, description: 'Field name, e.g. "Search" or "Weight (kg)"' }, text: { type: S } },
    },
  },
  {
    name: 'scroll',
    description: 'Scroll the screen.',
    parameters: { type: 'OBJECT', required: ['direction'], properties: { direction: { type: S, enum: ['down', 'up', 'top', 'bottom'] } } },
  },
  {
    name: 'end_conversation',
    description: 'End the session when the user says goodbye or asks you to stop listening.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  // BLOCKING: the coach waits for each result, so multi-step actions (find id, then open it) run in order.
].map((t) => ({ ...t, behavior: 'BLOCKING' })) as unknown as FunctionDeclaration[]

// ---------- helpers ----------

const n = (v: unknown) => Math.max(0, Math.round(Number(v) || 0))
const num = (v: unknown) => (v == null || v === '' ? undefined : Number(v))
const str = (v: unknown) => (v == null ? undefined : String(v))
const dateArg = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : today())
const mealType = (v: unknown): MealType | undefined => MEAL_TYPES.find((t) => t === v) as MealType | undefined

const mealTypeNow = (): MealType => {
  const h = new Date().getHours()
  return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 19 ? 'snack' : 'dinner'
}

function findInLibrary(query: string) {
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  const q = norm(query)
  const all = q.split(' ').filter(Boolean)
  const words = all.filter((w) => w.length > 2).map((w) => w.replace(/s$/, '')) // "up", "a" match too much
  if (!words.length) words.push(...all)
  // Whole phrase in the text scores highest, then how many words appear.
  const hits = (text: string) => {
    const t = norm(text)
    const found = words.filter((w) => t.includes(w)).length
    return found < words.length && words.length > 1 && found <= words.length / 2 ? 0 : found + (t.includes(q) ? 10 : 0)
  }
  const rank = <T,>(list: T[], text: (x: T) => string) =>
    list.map((x) => ({ x, score: hits(text(x)) })).filter((r) => r.score).sort((a, b) => b.score - a.score).map((r) => r.x)
  return {
    exercises: rank(LIBRARY, (e) => [e.name, e.id, e.category, e.kind, e.difficulty, ...e.primary, ...e.equipment].join(' '))
      .slice(0, 8).map((e) => ({ id: e.id, name: e.name, kind: e.kind, difficulty: e.difficulty, equipment: e.equipment, formCheck: e.hasFormCoach })),
    programs: rank(PROGRAMS, (p) => `${p.name} ${p.description} ${p.days.map((d) => d.label).join(' ')} program plan`)
      .slice(0, 4).map((p) => ({ id: p.id, name: p.name, days: p.days.map((d, i) => `${i + 1}: ${d.label}`) })),
    myRoutines: rank(get('workouts'), (w) => `${w.name} my routine saved`).slice(0, 5).map((w) => ({ id: w.id, name: w.name, days: w.days })),
  }
}

/** The app's own library first, then matches from the 1,500 ExerciseDB exercises when online. */
async function findEverywhere(query: string) {
  const own = findInLibrary(query)
  try {
    const { items, total } = await searchExercises({ name: query }, AbortSignal.timeout(5000), 10)
    return { ...own, moreExercises: items.map((e) => ({ id: e.id, name: e.name, equipment: e.equipment })), moreTotal: total }
  } catch {
    return own
  }
}

function dayTotals(date: string) {
  const meals = get('meals').filter((m) => m.date === date)
  const sum = (k: 'calories' | 'proteinG' | 'carbsG' | 'fatG') => meals.reduce((s, m) => s + m[k], 0)
  return { meals, totals: { calories: sum('calories'), proteinG: sum('proteinG'), carbsG: sum('carbsG'), fatG: sum('fatG') } }
}

export function todaySummary() {
  const { meals, totals } = dayTotals(today())
  return {
    meals: meals.map(({ name, type, calories }) => ({ name, type, calories })),
    totals,
    log: getLog(),
    targets: get('profile')?.targets ?? null,
  }
}

function progress(daysArg: unknown) {
  const days = Math.min(90, Math.max(1, Math.round(Number(daysArg) || 7)))
  const dates = lastDays(days)
  const logs = get('logs')
  const sessions = get('sessions').filter((s) => s.date >= dates[0])
  const perDay = dates.map((d) => {
    const log = logs.find((l) => l.date === d)
    return { date: d, calories: dayTotals(d).totals.calories, waterMl: log?.waterMl ?? 0, steps: log?.steps ?? 0, sleepHours: log?.sleepHours ?? 0, weightKg: log?.weightKg }
  })
  const weights = perDay.filter((d) => d.weightKg != null)
  // Streak: consecutive days up to today (or yesterday) with at least one workout.
  const workoutDays = new Set(get('sessions').map((s) => s.date))
  let streak = 0
  const back = lastDays(365).reverse()
  for (const [i, d] of back.entries()) {
    if (workoutDays.has(d)) streak++
    else if (i > 0 || streak > 0) break
  }
  const avg = (k: 'calories' | 'waterMl' | 'steps' | 'sleepHours') => Math.round(perDay.reduce((s, d) => s + d[k], 0) / days)
  return {
    days,
    averages: { calories: avg('calories'), waterMl: avg('waterMl'), steps: avg('steps'), sleepHours: Math.round((perDay.reduce((s, d) => s + d.sleepHours, 0) / days) * 10) / 10 },
    weight: weights.length ? { first: weights[0].weightKg, latest: weights.at(-1)!.weightKg, change: Math.round(((weights.at(-1)!.weightKg ?? 0) - (weights[0].weightKg ?? 0)) * 10) / 10 } : { latest: latestWeight(logs, get('profile')) },
    workouts: { count: sessions.length, minutes: Math.round(sessions.reduce((s, x) => s + x.durationSec, 0) / 60), caloriesBurned: Math.round(sessions.reduce((s, x) => s + x.caloriesBurned, 0)) },
    workoutStreakDays: streak,
    targets: get('profile')?.targets ?? null,
    perDay: days <= 14 ? perDay : undefined,
  }
}

function updateProfile(a: Record<string, unknown>) {
  const p = get('profile')
  if (!p) return { ok: false, error: 'No profile yet. Open the profile page so the user can set it up.' }
  const next = { ...p }
  if (a.name != null) next.name = String(a.name).slice(0, 40)
  if (a.age != null) next.age = Math.min(100, Math.max(13, n(a.age)))
  if (a.heightCm != null) next.heightCm = Math.min(250, Math.max(100, n(a.heightCm)))
  if (a.weightKg != null) next.weightKg = Math.round(Math.min(300, Math.max(25, Number(a.weightKg) || p.weightKg)) * 10) / 10
  if (a.goal != null && ['lose', 'gain', 'strength', 'maintain'].includes(String(a.goal))) next.goal = a.goal as Goal
  if (a.level != null && ['beginner', 'intermediate', 'advanced'].includes(String(a.level))) next.level = a.level as Level
  const bodyChanged = (['age', 'heightCm', 'weightKg', 'goal', 'level'] as const).some((k) => next[k] !== p[k])
  next.targets = bodyChanged ? targetsFor(next) : { ...p.targets }
  if (a.caloriesTarget != null) next.targets.calories = Math.max(1200, n(a.caloriesTarget))
  if (a.waterMlTarget != null) next.targets.waterMl = n(a.waterMlTarget)
  if (a.stepsTarget != null) next.targets.steps = n(a.stepsTarget)
  if (a.sleepHoursTarget != null) next.targets.sleepHours = Math.min(14, Number(a.sleepHoursTarget) || p.targets.sleepHours)
  const changes = Object.fromEntries(
    Object.entries({ ...next, ...next.targets }).filter(([k, v]) => k !== 'targets' && v !== ({ ...p, ...p.targets } as Record<string, unknown>)[k]),
  )
  if (!Object.keys(changes).length) return { ok: false, error: 'nothing to change' }
  if (a.confirmed !== true) return { ok: false, needsConfirmation: true, willChange: changes, say: 'Tell the user these changes and ask them to confirm.' }
  set('profile', next)
  if (a.weightKg != null) updateLog({ weightKg: next.weightKg })
  return { ok: true, changed: changes }
}

// ---------- the executor ----------

/** Runs one coach tool call. Every result is a small JSON object the coach reads. */
export function runTool(call: Pick<FunctionCall, 'name' | 'args'>): Record<string, unknown> | Promise<Record<string, unknown>> {
  const a = (call.args ?? {}) as Record<string, unknown>
  switch (call.name) {
    case 'log_meal': {
      const now = new Date()
      const type = mealType(a.mealType) ?? mealTypeNow()
      upsert('meals', {
        id: newId(), date: today(now), time: now.toTimeString().slice(0, 5), type,
        name: String(a.name ?? 'Meal').slice(0, 80), servingSize: String(a.servingSize ?? '').slice(0, 80),
        calories: n(a.calories), proteinG: n(a.proteinG), carbsG: n(a.carbsG), fatG: n(a.fatG), fiberG: n(a.fiberG),
        source: 'manual',
      })
      return { ok: true, loggedAs: type, today: todaySummary().totals }
    }
    case 'list_meals': {
      const date = dateArg(a.date)
      const { meals, totals } = dayTotals(date)
      return { date, meals: meals.map(({ id, time, type, name, servingSize, calories, proteinG }) => ({ id, time, type, name, servingSize, calories, proteinG })), totals }
    }
    case 'edit_meal': {
      const meal = get('meals').find((m) => m.id === a.id)
      if (!meal) return { ok: false, error: 'unknown meal id; call list_meals' }
      const next: Meal = { ...meal }
      if (a.name != null) next.name = String(a.name).slice(0, 80)
      if (a.servingSize != null) next.servingSize = String(a.servingSize).slice(0, 80)
      if (mealType(a.mealType)) next.type = mealType(a.mealType)!
      for (const k of ['calories', 'proteinG', 'carbsG', 'fatG', 'fiberG'] as const) if (a[k] != null) next[k] = n(a[k])
      upsert('meals', next)
      return { ok: true, meal: { name: next.name, servingSize: next.servingSize, type: next.type, calories: next.calories } }
    }
    case 'delete_meal': {
      const meal = get('meals').find((m) => m.id === a.id)
      if (!meal) return { ok: false, error: 'unknown meal id; call list_meals' }
      if (a.confirmed !== true) return { ok: false, needsConfirmation: true, say: `Ask: delete ${meal.name} (${meal.calories} kcal, ${meal.date})?` }
      remove('meals', meal.id)
      return { ok: true, deleted: meal.name }
    }
    case 'log_food_photo':
      go('/food')
      return { ok: true, say: 'Food logger is open: tell the user to tap the photo button and take a picture of the plate.' }
    case 'update_daily_log': {
      const log = getLog()
      const patch: Parameters<typeof updateLog>[0] = {}
      if (a.addWaterMl != null) patch.waterMl = log.waterMl + n(a.addWaterMl)
      if (a.sleepHours != null) patch.sleepHours = Math.min(24, Math.max(0, Number(a.sleepHours) || 0))
      if (a.steps != null) patch.steps = n(a.steps)
      if (a.weightKg != null) patch.weightKg = Math.round((Number(a.weightKg) || 0) * 10) / 10
      updateLog(patch)
      return { ok: true, log: getLog() }
    }
    case 'get_today_summary':
      return todaySummary()
    case 'get_daily_log': {
      const date = dateArg(a.date)
      return { date, log: getLog(date), food: dayTotals(date).totals }
    }
    case 'get_progress':
      return progress(a.days)
    case 'get_profile':
      return { profile: get('profile') }
    case 'update_profile':
      return updateProfile(a)
    case 'open_page': {
      const path = PAGES[String(a.page)]
      if (!path) return { ok: false, error: 'unknown page' }
      go(path)
      return { ok: true }
    }
    case 'go_back':
      history.back()
      return { ok: true }
    case 'find_in_library':
      return findEverywhere(String(a.query ?? ''))
    case 'open_exercise': {
      const ex = findExercise(String(a.id))
      if (!ex) return { ok: false, error: 'unknown id; use find_in_library' }
      go(`${ex.kind === 'yoga' ? '/yoga' : '/workouts'}?exercise=${ex.id}`)
      return { ok: true, opened: ex.name }
    }
    case 'start_workout': {
      const id = String(a.id ?? '')
      if (a.type === 'exercise') {
        const ex = findExercise(id)
        if (!ex) return { ok: false, error: 'unknown exercise id' }
        go(`/workouts?start=exercise:${id}`)
        return { ok: true, started: ex.name }
      }
      if (a.type === 'program') {
        const prog = PROGRAMS.find((p) => p.id === id)
        const day = Math.max(1, Math.round(Number(a.day) || 1))
        if (!prog?.days[day - 1]) return { ok: false, error: `unknown program or day; it has ${prog?.days.length ?? 0} days` }
        go(`/routines?start=program:${id}:${day - 1}`)
        return { ok: true, started: `${prog.name}: ${prog.days[day - 1].label}` }
      }
      const w = get('workouts').find((x) => x.id === id)
      if (!w?.items.length) return { ok: false, error: 'unknown or empty routine' }
      go(`/routines?start=workout:${id}`)
      return { ok: true, started: w.name }
    }
    case 'workout_control': {
      if (!workout) return { ok: false, error: 'No workout is running. Use start_workout first.' }
      switch (a.action) {
        case 'status': return { ok: true, ...workout.status() }
        case 'done_set': workout.doneSet(); break
        case 'skip': workout.skip(); break
        case 'finish': workout.finish(); break
        case 'exit':
          if (a.confirmed !== true) return { ok: false, needsConfirmation: true, say: 'Ask: leave the workout without saving?' }
          workout.exit()
          return { ok: true }
        default: return { ok: false, error: 'unknown action' }
      }
      return { ok: true, ...workout?.status() }
    }
    case 'create_routine': {
      const ids = Array.isArray(a.exerciseIds) ? a.exerciseIds.map(String) : []
      const items = ids.map(findExercise).filter((e) => !!e).map((e) => ({ exerciseId: e.id, sets: e.rx.sets, reps: e.rx.reps, holdSec: e.rx.holdSec, restSec: e.rx.restSec }))
      if (!items.length) return { ok: false, error: 'no known exercise ids; use find_in_library' }
      const days = Array.isArray(a.days) ? (a.days.filter((d) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].includes(String(d))) as Weekday[]) : undefined
      const id = newId()
      upsert('workouts', { id, name: String(a.name ?? 'My routine').slice(0, 60), items, ...(days?.length && { days }) })
      return { ok: true, id, exercises: items.length, skipped: ids.length - items.length, say: 'Saved in Routines. Offer to start it.' }
    }
    case 'start_form_check': {
      const ex = findExercise(String(a.exercise ?? ''))
      if (!ex) return { ok: false, error: 'unknown exercise id; use find_in_library' }
      go(`/vision-coach?exercise=${encodeURIComponent(ex.id)}&autostart=1`)
      return { ok: true, exercise: ex.name, say: 'Camera is starting; you will see the user once they allow it.' }
    }
    case 'form_check_control': {
      if (!form) return { ok: false, error: 'No form check is running. Use start_form_check.' }
      if (a.action === 'stop') {
        const before = form.status()
        form.stop()
        return { ok: true, stopped: true, result: before }
      }
      return { ok: true, ...form.status() }
    }
    case 'read_screen':
      return readScreen()
    case 'tap':
      return tap({ index: num(a.index), name: str(a.name), confirmed: a.confirmed === true })
    case 'type_text':
      return typeInto({ index: num(a.index), name: str(a.name), text: String(a.text ?? '') })
    case 'scroll':
      return scroll(String(a.direction))
    case 'end_conversation':
      setTimeout(endSession, 2500) // let the goodbye finish playing
      return { ok: true }
    default:
      return { ok: false, error: `unknown tool ${call.name}` }
  }
}

/** Short label for what the coach did, shown in the transcript. */
export function actionLabel(name: string, args: Record<string, unknown> | undefined, result: Record<string, unknown>): string | null {
  const a = args ?? {}
  if (result.needsConfirmation || a.action === 'status') return null // asking first, or just a read
  const what: Record<string, string> = {
    log_meal: `Logged ${a.name ?? 'a meal'}`,
    edit_meal: 'Updated a meal',
    delete_meal: `Deleted ${result.deleted ?? 'a meal'}`,
    log_food_photo: 'Opened Food logger',
    update_daily_log: 'Updated today’s log',
    update_profile: 'Updated your profile',
    open_page: `Opened ${String(a.page ?? 'page').replace(/_/g, ' ')}`,
    open_exercise: `Opened ${result.opened ?? 'the exercise'}`,
    start_workout: `Started ${result.started ?? 'the workout'}`,
    workout_control: `Workout: ${String(a.action ?? '').replace('_', ' ')}`,
    create_routine: `Saved routine “${a.name ?? ''}”`,
    start_form_check: `Started form check: ${result.exercise ?? a.exercise ?? ''}`,
    form_check_control: a.action === 'stop' ? 'Stopped the form check' : '',
    tap: `Tapped “${a.name ?? `#${a.index}`}”`,
    type_text: 'Typed into a field',
    scroll: 'Scrolled',
    go_back: 'Went back',
  }
  const label = what[name]
  if (!label) return null // reads (summaries, lookups) are not worth a line
  return `${result.ok === false ? '✗' : '✓'} ${label}${result.ok === false && result.error ? ` (${result.error})` : ''}`
}
