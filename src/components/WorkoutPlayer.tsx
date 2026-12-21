// Guided workout player (synopsis 5.2): sets, reps, hold and rest timers; saves a Session with MET-based calories.
import { useEffect, useRef, useState } from 'react'
import type { Session, WorkoutItem } from '../types'
import { findExercise } from '../lib/library'
import { useRemote } from '../lib/useRemote'
import { newId, today, upsert, useStore } from '../lib/store'
import { kcal } from '../lib/workout'
import { setWorkoutControls } from '../lib/agentTools'
import ExerciseGif from './ExerciseGif'
import { card, muted, row } from './ui'

type Phase = 'work' | 'rest' | 'done'
type DoneSet = Session['sets'][number] & { activeSec: number }

interface Props { title: string; items: WorkoutItem[]; workoutId?: string; onExit: () => void }

export default function WorkoutPlayer({ title, items, workoutId, onExit }: Props) {
  const weightKg = useStore('profile')?.weightKg ?? 65
  const [idx, setIdx] = useState(0)
  const [set, setSet] = useState(1)
  const [phase, setPhase] = useState<Phase>('work')
  const [holding, setHolding] = useState(false)
  const [now, setNow] = useState(Date.now())
  const [saved, setSaved] = useState('')
  const startedAt = useRef(new Date())
  const phaseStart = useRef(Date.now())
  const done = useRef<DoneSet[]>([])

  useRemote(items.map((i) => i.exerciseId))
  const item = items[idx]
  const ex = item && findExercise(item.exerciseId)
  const perSide = !!ex?.rx.perSide
  const holdTotal = (item?.holdSec ?? 0) * (perSide ? 2 : 1)
  const elapsed = (now - phaseStart.current) / 1000

  // One clock drives every countdown.
  useEffect(() => {
    if (phase === 'done') return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [phase])

  // Auto-advance when a hold or a rest finishes.
  useEffect(() => {
    if (phase === 'work' && holding && elapsed >= holdTotal) finishSet()
    else if (phase === 'rest' && elapsed >= item.restSec) next()
  })

  // The voice coach can check and drive the workout ("done", "skip rest", "finish").
  const api = useRef({ status: () => ({}), doneSet: () => {}, skip: () => {}, finish: () => {}, exit: () => {} })
  api.current = {
    status: () => ({
      workout: title, phase, exercise: ex?.name, exerciseNumber: idx + 1, of: items.length, set, sets: item?.sets,
      reps: item?.reps, holdSec: item?.holdSec, timerRunning: holding,
      secondsLeft: phase === 'rest' ? Math.max(0, Math.round(item.restSec - elapsed)) : holding ? Math.max(0, Math.round(holdTotal - elapsed)) : undefined,
    }),
    doneSet: () => { if (phase === 'work') finishSet() },
    skip: () => { if (phase !== 'done') next() },
    finish: () => { if (phase !== 'done') finish() },
    exit: onExit,
  }
  useEffect(() => {
    setWorkoutControls({ status: () => api.current.status(), doneSet: () => api.current.doneSet(), skip: () => api.current.skip(), finish: () => api.current.finish(), exit: () => api.current.exit() })
    return () => setWorkoutControls(null)
  }, [])

  function begin(p: Phase) {
    phaseStart.current = Date.now()
    setNow(Date.now())
    setPhase(p)
  }

  function finishSet() {
    const activeSec = Math.round((Date.now() - phaseStart.current) / 1000)
    done.current.push({ exerciseId: item.exerciseId, reps: item.reps ?? 0, holdSec: item.holdSec ? Math.min(activeSec, holdTotal) : undefined, activeSec })
    setHolding(false)
    navigator.vibrate?.(200)
    const last = set >= item.sets && idx >= items.length - 1
    if (last) return finish()
    if (item.restSec > 0) begin('rest')
    else next()
  }

  function next() {
    setHolding(false)
    if (set < item.sets) setSet(set + 1)
    else { setIdx(idx + 1); setSet(1) }
    begin('work')
  }

  function finish() {
    setPhase('done')
    const sets = done.current
    if (!sets.length) return setSaved('No sets completed, so nothing was saved.')
    const calories = sets.reduce((t, s) => t + kcal(findExercise(s.exerciseId)?.met ?? 3, weightKg, s.activeSec), 0)
    upsert('sessions', {
      id: newId(), date: today(), startedAt: startedAt.current.toISOString(),
      durationSec: Math.round((Date.now() - startedAt.current.getTime()) / 1000), source: 'player', workoutId,
      sets: sets.map(({ exerciseId, reps, holdSec }) => ({ exerciseId, reps, holdSec })),
      caloriesBurned: Math.round(calories * 10) / 10,
    })
    setSaved(`Saved: ${sets.length} sets, ≈ ${Math.round(calories)} kcal.`)
  }

  if (phase === 'done')
    return (
      <section style={card}>
        <h2>🎉 Workout complete</h2>
        <p>{saved}</p>
        <p style={muted}>Calories are an estimate (MET × weight × time) and tend to run high.</p>
        <button onClick={onExit}>Back</button>
      </section>
    )
  if (!item || !ex) return <p>This workout is empty. <button onClick={onExit}>Back</button></p>

  const nextItem = set < item.sets ? item : items[idx + 1]
  const nextEx = nextItem && findExercise(nextItem.exerciseId)
  const target = item.holdSec ? `${item.holdSec} s${perSide ? ' each side' : ''}` : `${item.reps} ${ex.category === 'pranayama' ? 'rounds' : 'reps'}${perSide ? ' each side' : ''}`
  const left = Math.max(0, Math.ceil((phase === 'rest' ? item.restSec : holdTotal) - elapsed))

  return (
    <section>
      <div style={{ ...row, justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        <button onClick={finish}>Finish and save</button>
      </div>
      <p style={muted}>Exercise {idx + 1} of {items.length}</p>
      <progress value={idx} max={items.length} style={{ width: '100%' }} />

      {phase === 'rest' ? (
        <div style={{ ...card, textAlign: 'center', marginTop: 12 }}>
          <h3>Rest</h3>
          <div style={{ fontSize: 56, fontWeight: 700 }} aria-live="polite">{left}s</div>
          {nextEx && <p>Next: <b>{nextEx.name}</b></p>}
          <button onClick={next}>Skip rest</button>
        </div>
      ) : (
        <div style={{ ...card, marginTop: 12 }}>
          <h3 style={{ marginTop: 0 }}>{ex.name}</h3>
          {ex.gifUrl && <div className="exercise-figure"><ExerciseGif url={ex.gifUrl} name={ex.name} icon={ex.kind === 'yoga' ? 'yoga' : 'dumbbell'} /></div>}
          <p style={{ fontSize: 22 }}>Set {set} of {item.sets}: <b>{target}</b></p>
          {item.holdSec ? (
            holding ? (
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 56, fontWeight: 700 }} aria-live="polite">{left}s</div>
                {perSide && <p>{elapsed < (item.holdSec ?? 0) ? 'First side' : 'Switch sides'}</p>}
                <button onClick={finishSet}>Done</button>
              </div>
            ) : (
              <button onClick={() => { begin('work'); setHolding(true) }}>▶ Start {item.holdSec} s timer</button>
            )
          ) : (
            <button onClick={finishSet}>✓ Done set</button>
          )}
          <details style={{ marginTop: 12 }}>
            <summary>How to do it</summary>
            <ol>{ex.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            {ex.tips.length > 0 && <p><b>Tips:</b> {ex.tips.join(' ')}</p>}
            <p style={muted}><b>Safety:</b> {ex.safety[0]}</p>
          </details>
        </div>
      )}
      <button onClick={onExit} style={{ marginTop: 12 }}>Exit without saving</button>
    </section>
  )
}
