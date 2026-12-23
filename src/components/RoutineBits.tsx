// Small pieces shared by the routine screens: picture thumbnails of a routine, and a − / + number control.
import type { WorkoutItem } from '../types'
import { findExercise } from '../lib/library'
import ExerciseGif from './ExerciseGif'

/** Up to 4 pictures of a routine's exercises (those with an animation first). */
export function Thumbs({ items, size = 64 }: { items: WorkoutItem[]; size?: number }) {
  const ex = [...new Set(items.map((i) => i.exerciseId))].map((id) => findExercise(id)).filter((e) => !!e)
  const pics = [...ex.filter((e) => e.gifUrl), ...ex.filter((e) => !e.gifUrl)].slice(0, 4)
  return (
    <div className="thumbs" style={{ ['--t' as string]: `${size}px` }}>
      {pics.map((e) => <ExerciseGif key={e.id} url={e.gifUrl} name={e.name} icon={e.kind === 'yoga' ? 'yoga' : 'dumbbell'} />)}
      {ex.length > 4 && <span className="thumbs-more">+{ex.length - 4}</span>}
    </div>
  )
}

export function Stepper({ label, value, min = 0, step = 1, onChange }: { label: string; value: number; min?: number; step?: number; onChange: (v: number) => void }) {
  return (
    <span className="stepper">
      <button type="button" aria-label={`Fewer ${label}`} onClick={() => onChange(Math.max(min, value - step))} disabled={value <= min}>−</button>
      <span><b>{value}</b> {label}</span>
      <button type="button" aria-label={`More ${label}`} onClick={() => onChange(value + step)}>+</button>
    </span>
  )
}
