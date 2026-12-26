// AI week planner: what the app sends to the ai-planner function, and how its answer becomes routines.
// The AI may only pick exercises from our own library (sent as a short catalogue); anything else is dropped here.
import type { Exercise, Goal, Level, Weekday, WorkoutItem } from '../types'
import { findExercise, LIBRARY } from './library.ts'

export const PLAN_DAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export type Kit = 'dumbbells' | 'band'
export type Focus = 'strength' | 'cardio' | 'yoga' | 'flexibility' | 'back'

export interface PlanAsk {
  goal: Goal
  level: Level
  /** Workout days per week, 2–6. */
  days: number
  /** Minutes per workout. */
  minutes: number
  kit: Kit[]
  focus: Focus[]
  /** Free text, e.g. "knee pain" or "mornings only". Sent to the AI. */
  notes: string
  age?: number
}

export interface PlanDay { day: Weekday; name: string; items: WorkoutItem[] }
export interface Plan { title: string; summary: string; days: PlanDay[]; rest: Partial<Record<Weekday, string>>; tips: string[] }

/** Marks routines saved from an AI plan, so a new plan can replace the old one. */
export const AI_TAG = ' · AI plan'

const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced']

/** Can this exercise be done with the person's kit? A mat, wall and chair are assumed at home. */
export function hasKit(e: Exercise, kit: Kit[]): boolean {
  const eq = e.equipment.map((x) => x.toLowerCase())
  if (!eq.length || eq.some((x) => x === 'none' || x.includes('optional') || x.includes('water bottle'))) return true
  const needs = eq.flatMap((x) => (/dumbbell/.test(x) ? ['dumbbells' as Kit] : /band/.test(x) ? ['band' as Kit] : []))
  return !needs.length || needs.some((k) => kit.includes(k))
}

/** The exercises the AI may choose from: right level and kit, as short "id|name|kind|category|level|reps-or-hold" lines. */
export function catalogue(ask: Pick<PlanAsk, 'level' | 'kit'>): string[] {
  const top = LEVELS.indexOf(ask.level)
  return LIBRARY.filter((e) => !e.source && LEVELS.indexOf(e.difficulty) <= top && hasKit(e, ask.kit)).map((e) =>
    [e.id, e.name, e.kind === 'yoga' ? 'yoga' : 'exercise', e.category, e.difficulty, e.rx.holdSec ? 'hold' : 'reps', e.primary.slice(0, 2).join('+')].join('|'),
  )
}

const clamp = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d
}
const text = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

/** The AI's answer -> a plan with only known exercises and sensible numbers; null if no usable workout day. */
export function toPlan(raw: unknown, allowed: Set<string>): Plan | null {
  const r = (raw ?? {}) as Record<string, unknown>
  const days: PlanDay[] = []
  const rest: Plan['rest'] = {}
  const seen = new Set<Weekday>()
  for (const d of Array.isArray(r.days) ? r.days : []) {
    const day = PLAN_DAYS.find((x) => x.toLowerCase() === String((d as { day?: unknown })?.day ?? '').slice(0, 3).toLowerCase())
    if (!day || seen.has(day)) continue
    const items: WorkoutItem[] = []
    for (const it of Array.isArray(d.items) ? d.items : []) {
      const e = allowed.has(String(it?.id)) ? findExercise(String(it.id)) : undefined
      if (!e || items.length >= 10) continue
      const timed = !!e.rx.holdSec
      items.push({
        exerciseId: e.id,
        sets: clamp(it.sets, 1, 6, e.rx.sets),
        ...(timed ? { holdSec: clamp(it.holdSec ?? it.seconds, 10, 600, e.rx.holdSec!) } : { reps: clamp(it.reps, 1, 50, e.rx.reps ?? 10) }),
        restSec: clamp(it.restSec, 0, 180, e.rx.restSec),
      })
    }
    seen.add(day)
    if (items.length) days.push({ day, name: text(d.name, 48) || 'Workout', items })
    else rest[day] = text(d.note, 80) || 'Rest'
  }
  if (!days.length) return null
  days.sort((a, b) => PLAN_DAYS.indexOf(a.day) - PLAN_DAYS.indexOf(b.day))
  return {
    title: text(r.title, 60) || 'Your week',
    summary: text(r.summary, 300),
    days,
    rest,
    tips: (Array.isArray(r.tips) ? r.tips : []).map((t) => text(t, 160)).filter(Boolean).slice(0, 3),
  }
}
