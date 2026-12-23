// Log a workout done on your own, without the camera or the player: an everyday activity (walk, cricket…),
// some exercises, or one of your routines. It counts toward calories, WHO minutes and the muscle map.
import { useState } from 'react'
import type { Session, Workout, WorkoutItem } from '../types'
import { findExercise, itemFor } from '../lib/library'
import { newId, today, upsert, useStore } from '../lib/store'
import { useRemote } from '../lib/useRemote'
import { estimateMinutes, kcal } from '../lib/workout'
import ExerciseGif from './ExerciseGif'
import ExercisePicker from './ExercisePicker'
import Icon from './Icon'
import { Stepper } from './RoutineBits'
import { muted, row } from './ui'

/** Everyday activities with a picture and their MET (2024 Adult Compendium, approximate). */
export const ACTIVITIES = [
  { id: 'walk', emoji: '🚶', name: 'Walk', met: 3.5 }, { id: 'brisk-walk', emoji: '🚶‍♀️', name: 'Brisk walk', met: 4.3 },
  { id: 'run', emoji: '🏃', name: 'Run', met: 8 }, { id: 'cycle', emoji: '🚴', name: 'Cycling', met: 6.8 },
  { id: 'swim', emoji: '🏊', name: 'Swimming', met: 6 }, { id: 'yoga', emoji: '🧘', name: 'Yoga class', met: 2.5 },
  { id: 'gym', emoji: '🏋️', name: 'Gym workout', met: 5 }, { id: 'dance', emoji: '💃', name: 'Dance', met: 5 },
  { id: 'cricket', emoji: '🏏', name: 'Cricket', met: 4.8 }, { id: 'badminton', emoji: '🏸', name: 'Badminton', met: 5.5 },
  { id: 'football', emoji: '⚽', name: 'Football', met: 7 }, { id: 'stairs', emoji: '🪜', name: 'Stairs', met: 4 },
  { id: 'housework', emoji: '🧹', name: 'Housework', met: 3.3 }, { id: 'garden', emoji: '🌱', name: 'Gardening', met: 3.8 },
]

const yesterday = () => today(new Date(Date.now() - 864e5))

export default function LogWorkout({ routine, onDone }: { routine?: Workout; onDone: (msg?: string) => void }) {
  const weightKg = useStore('profile')?.weightKg ?? 65
  const [mode, setMode] = useState<'activity' | 'exercises'>(routine ? 'exercises' : 'activity')
  const [activity, setActivity] = useState('')
  const [items, setItems] = useState<WorkoutItem[]>(routine?.items ?? [])
  const [minutes, setMinutes] = useState(routine ? estimateMinutes(routine.items) : 30)
  const [date, setDate] = useState(today())
  const [adding, setAdding] = useState(!routine)
  useRemote(items.map((i) => i.exerciseId))

  const act = ACTIVITIES.find((a) => a.id === activity)
  const met = mode === 'activity' ? act?.met ?? 0
    : items.length ? items.reduce((t, it) => t + (findExercise(it.exerciseId)?.met ?? 3.5), 0) / items.length : 0
  const calories = Math.round(kcal(met, weightKg, minutes * 60) * 10) / 10
  const ready = minutes > 0 && (mode === 'activity' ? !!act : items.length > 0)

  function save() {
    const title = mode === 'activity' ? act!.name : routine?.name ?? 'My workout'
    const session: Session = {
      id: newId(), date, startedAt: new Date(`${date}T${new Date().toTimeString().slice(0, 8)}`).toISOString(),
      durationSec: minutes * 60, source: 'manual', title, workoutId: routine?.id, caloriesBurned: calories,
      sets: mode === 'activity' ? [] : items.flatMap((it) => Array.from({ length: it.sets }, () => ({ exerciseId: it.exerciseId, reps: it.reps ?? 0, holdSec: it.holdSec }))),
    }
    upsert('sessions', session)
    onDone(`Logged "${title}": ${minutes} min, ≈ ${Math.round(calories)} kcal${date === today() ? ' today' : ''}.`)
  }

  return (
    <div>
      <button type="button" onClick={() => onDone()}>← Back</button>
      <h2>Log a workout you did</h2>
      <p style={muted}>No camera or plan needed. It still counts toward your calories, activity minutes and muscle map.</p>

      <div style={{ ...row, margin: '8px 0 16px' }}>
        <b>When?</b>
        <button type="button" aria-pressed={date === today()} onClick={() => setDate(today())}>Today</button>
        <button type="button" aria-pressed={date === yesterday()} onClick={() => setDate(yesterday())}>Yesterday</button>
        <input type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Date" />
      </div>

      {!routine && (
        <div role="tablist" aria-label="What did you do" style={{ marginBottom: 14, maxWidth: 520 }}>
          <button type="button" role="tab" aria-selected={mode === 'activity'} onClick={() => setMode('activity')}>An activity</button>
          <button type="button" role="tab" aria-selected={mode === 'exercises'} onClick={() => setMode('exercises')}>Exercises</button>
        </div>
      )}

      {mode === 'activity' ? (
        <div className="activity-grid">
          {ACTIVITIES.map((a) => (
            <button key={a.id} type="button" aria-pressed={activity === a.id} onClick={() => setActivity(a.id)}>
              <span aria-hidden style={{ fontSize: 34 }}>{a.emoji}</span>{a.name}
            </button>
          ))}
        </div>
      ) : (
        <>
          {routine && <p><b>{routine.name}</b> · remove anything you skipped, or change the numbers.</p>}
          <ol className="build-list">
            {items.map((it, i) => {
              const e = findExercise(it.exerciseId)
              const set = (patch: Partial<WorkoutItem>) => setItems(items.map((x, j) => (j === i ? { ...x, ...patch } : x)))
              return (
                <li key={i} className="card">
                  <ExerciseGif url={e?.gifUrl} name={e?.name ?? ''} icon={e?.kind === 'yoga' ? 'yoga' : 'dumbbell'} />
                  <div className="build-body">
                    <b>{e?.name ?? it.exerciseId}</b>
                    <div className="steppers">
                      <Stepper label="sets" value={it.sets} min={1} onChange={(v) => set({ sets: v })} />
                      {it.holdSec !== undefined
                        ? <Stepper label="seconds" value={it.holdSec} min={5} step={5} onChange={(v) => set({ holdSec: v })} />
                        : <Stepper label="reps" value={it.reps ?? 10} min={1} onChange={(v) => set({ reps: v })} />}
                    </div>
                  </div>
                  <div className="build-move"><button type="button" aria-label="Remove" onClick={() => setItems(items.filter((_, j) => j !== i))}><Icon name="trash" size={16} /></button></div>
                </li>
              )
            })}
          </ol>
          <button type="button" className="btn-soft" onClick={() => setAdding(!adding)}>{adding ? 'Hide pictures' : '+ Add exercises'}</button>
          {adding && <div className="card" style={{ marginTop: 8 }}><ExercisePicker picked={items.map((i) => i.exerciseId)} onPick={(e) => setItems([...items, itemFor(e)])} /></div>}
        </>
      )}

      <div className="card" style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <b>How long?</b>
          <div style={{ ...row, marginTop: 6 }}>
            <Stepper label="minutes" value={minutes} min={1} step={5} onChange={setMinutes} />
            {[15, 30, 45, 60].map((m) => <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{m}</button>)}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 26, fontWeight: 800 }}>≈ {Math.round(calories)} kcal</div>
          <div style={{ ...muted, fontSize: 12 }}>MET {met.toFixed(1)} × {weightKg} kg × {minutes} min</div>
        </div>
        <button type="button" className="btn-primary" style={{ minHeight: 52, flex: '1 1 200px' }} disabled={!ready} onClick={save}><Icon name="check" size={18} />Save</button>
      </div>
    </div>
  )
}
