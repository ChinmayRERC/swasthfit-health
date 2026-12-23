// ExerciseDB (AscendAPI) free library: 1,500 exercises with animated GIFs, always loaded live from their server.
// Their rules: exercise ids may be saved, everything else (names, steps, GIF links) may not, so results live only
// in memory while the app is open. Do not add this API to the service-worker cache or bundle its data.
import type { Exercise, Muscle } from '../types'
import { addRemote, remoteId } from './library.ts'

const API = 'https://oss.exercisedb.dev/api/v1/exercises'
const PAGE_SIZE = 25 // documented maximum

export interface ApiExercise {
  exerciseId: string; name: string; gifUrl: string
  bodyParts: string[]; equipments: string[]; targetMuscles: string[]; secondaryMuscles: string[]; instructions: string[]
}

export const BODY_PARTS = ['back', 'cardio', 'chest', 'lower arms', 'lower legs', 'neck', 'shoulders', 'upper arms', 'upper legs', 'waist']
export const EQUIPMENT = [
  'bodyweight', 'dumbbell', 'barbell', 'EZ bar', 'kettlebell', 'resistance band', 'cable', 'leverage machine', 'smith machine',
  'sled machine', 'stability ball', 'medicine ball', 'bosu ball', 'roller', 'rope', 'ab wheel', 'suspension trainer', 'weighted', 'assisted',
]

const MUSCLE: Record<string, Muscle> = {
  sternocleidomastoid: 'neck', 'levator scapulae': 'neck', trapezius: 'traps', deltoids: 'shoulders', 'rear deltoids': 'shoulders',
  'rotator cuff': 'shoulders', pectorals: 'chest', 'serratus anterior': 'chest', biceps: 'biceps', brachialis: 'biceps', triceps: 'triceps',
  forearms: 'forearms', 'wrist extensors': 'forearms', 'wrist flexors': 'forearms', 'grip muscles': 'forearms', wrists: 'forearms', hands: 'forearms',
  'latissimus dorsi': 'upper-back', rhomboids: 'upper-back', 'upper back': 'upper-back', back: 'upper-back', 'erector spinae': 'lower-back',
  abdominals: 'abs', core: 'abs', obliques: 'obliques', 'hip flexors': 'hip-flexors', glutes: 'glutes', abductors: 'abductors', adductors: 'adductors',
  quadriceps: 'quadriceps', hamstrings: 'hamstrings', calves: 'calves', soleus: 'calves',
}
const muscles = (names: string[]) => [...new Set(names.map((n) => MUSCLE[n]).filter(Boolean))]

/** Turns an ExerciseDB record into the app's own shape. Sets, reps, calories and safety are SwasthFit defaults. */
export function toExercise(r: ApiExercise): Exercise {
  const part = r.bodyParts[0] ?? ''
  const stretch = /stretch/i.test(r.name)
  const category = stretch ? 'stretch' : part === 'cardio' ? 'cardio' : part === 'waist' ? 'core' : /legs/.test(part) ? 'lower body' : 'upper body'
  const primary = muscles(r.targetMuscles)
  return {
    id: remoteId(r.exerciseId), kind: 'exercise', category, hasFormCoach: false, source: 'exercisedb', gifUrl: r.gifUrl,
    name: r.name.charAt(0).toUpperCase() + r.name.slice(1),
    primary, secondary: muscles(r.secondaryMuscles).filter((m) => !primary.includes(m)),
    difficulty: 'beginner', // not in the free data; never shown for these exercises
    equipment: r.equipments.map((e) => (e === 'bodyweight' ? 'none' : e)),
    steps: r.instructions.map((s) => s.replace(/^Step:\d+\s*/, '')), tips: [], mistakes: [], benefits: [],
    safety: [stretch ? 'Hold gently; never bounce or force the stretch.' : 'Start light, move with control and breathe out on the effort.'],
    ...(stretch ? { rx: { sets: 2, holdSec: 30, restSec: 15 }, met: 2.3, metCode: '02101' }
      : category === 'cardio' ? { rx: { sets: 3, holdSec: 30, restSec: 30 }, met: 3.8, metCode: '02022' }
        : { rx: { sets: 3, reps: 10, restSec: 60 }, met: 3.5, metCode: '≈02054' }),
  }
}

async function call(url: string, signal?: AbortSignal) {
  const res = await fetch(url, { signal })
  if (res.status === 429) throw new Error('The exercise library is busy. Please wait a minute and try again.')
  if (!res.ok) throw new Error('The exercise library is not responding. Please try again later.')
  return res.json()
}

export interface Search { name?: string; bodyPart?: string; equipment?: string; after?: string }
export interface Page { items: Exercise[]; total: number; next?: string }

/** One page of the library. Pass the previous page's `next` as `after` to continue. */
export async function searchExercises(s: Search, signal?: AbortSignal, limit = PAGE_SIZE): Promise<Page> {
  const q = new URLSearchParams({ limit: String(limit) })
  if (s.name) q.set('name', s.name)
  if (s.bodyPart) q.set('bodyParts', s.bodyPart)
  if (s.equipment) q.set('equipments', s.equipment)
  if (s.after) q.set('after', s.after)
  const { data, meta } = (await call(`${API}?${q}`, signal)) as { data: ApiExercise[]; meta: { total: number; hasNextPage: boolean; nextCursor?: string } }
  const items = data.map(toExercise)
  addRemote(items)
  return { items, total: meta.total, next: meta.hasNextPage ? meta.nextCursor : undefined }
}

/** Loads one exercise by its app id, e.g. from a saved routine. */
export async function loadExercise(id: string) {
  const { data } = (await call(`${API}/${encodeURIComponent(id.replace(/^edb-/, ''))}`)) as { data: ApiExercise }
  addRemote([toExercise(data)])
}

/** ExerciseDB groups exercises by body part, not muscle. */
export const MUSCLE_PART: Record<Muscle, string> = {
  neck: 'neck', traps: 'back', shoulders: 'shoulders', chest: 'chest', biceps: 'upper arms', triceps: 'upper arms', forearms: 'lower arms',
  'upper-back': 'back', 'lower-back': 'back', abs: 'waist', obliques: 'waist', 'hip-flexors': 'waist', glutes: 'upper legs',
  abductors: 'upper legs', adductors: 'upper legs', quadriceps: 'upper legs', hamstrings: 'upper legs', calves: 'lower legs',
}
