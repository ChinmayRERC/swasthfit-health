// Guided workout player (synopsis 5.2): sets, reps, hold and rest timers; saves a Session with MET-based calories.
import { useEffect, useRef, useState } from 'react'
import type { Session, WorkoutItem } from '../types'
import { findExercise } from '../lib/library'
import { useRemote } from '../lib/useRemote'
import { newId, today, upsert, useStore } from '../lib/store'
import { kcal } from '../lib/workout'
import { setWorkoutControls } from '../lib/agentTools'
import { clearActive, saveActive, type ActiveWorkout } from '../lib/activeWorkout'
import ExerciseGif from './ExerciseGif'
import CoachView from './CoachView'
import Icon from './Icon'
import { say, setupTip, useCameraCoach } from '../lib/useCameraCoach'
import { card, muted, row } from './ui'

type Phase = 'work' | 'rest' | 'done'
type DoneSet = Session['sets'][number] & { activeSec: number }

interface Props {
  title: string; items: WorkoutItem[]; workoutId?: string; onExit: () => void
  /** Start with the camera counting. */ camera?: boolean
  /** Carry on a workout that was interrupted (refresh, app closed). */ resume?: ActiveWorkout
}

export default function WorkoutPlayer({ title, items, workoutId, onExit, camera = false, resume }: Props) {
  const weightKg = useStore('profile')?.weightKg ?? 65
  const [idx, setIdx] = useState(resume?.idx ?? 0)
  const [set, setSet] = useState(resume?.set ?? 1)
  const [phase, setPhase] = useState<Phase>('work')
  const [holding, setHolding] = useState(false)
  const [now, setNow] = useState(Date.now())
  const [saved, setSaved] = useState('')
  const startedAt = useRef(resume ? new Date(resume.startedAt) : new Date())
  const phaseStart = useRef(Date.now())
  const done = useRef<DoneSet[]>(resume?.done ?? [])
  // Pause freezes every timer: elapsed time is measured up to the moment of pausing.
  const [pausedAt, setPausedAt] = useState<number | null>(null)

  // Save progress after every change of set, so a refresh can pick up here.
  useEffect(() => {
    if (phase !== 'done') saveActive({ title, items, workoutId, idx, set, startedAt: startedAt.current.toISOString(), done: done.current })
  }, [idx, set, phase])

  useRemote(items.map((i) => i.exerciseId))
  const item = items[idx]
  const ex = item && findExercise(item.exerciseId)
  const perSide = !!ex?.rx.perSide
  const holdTotal = (item?.holdSec ?? 0) * (perSide ? 2 : 1)
  const elapsed = ((pausedAt ?? now) - phaseStart.current) / 1000

  // Camera mode: the camera counts reps and times holds, and the set ends by itself at the target.
  const [useCam, setUseCam] = useState(camera)
  const coach = useCameraCoach(item?.exerciseId ?? '')
  const camOn = useCam && coach.status === 'running'
  useEffect(() => { if (useCam && coach.status === 'idle' && phase !== 'done') void coach.start() }, [useCam])
  useEffect(() => {
    if (!camOn) return
    if (phase === 'work' && pausedAt === null) coach.setPaused(false)
    else coach.setPaused(true)
  }, [phase, idx, set, camOn, pausedAt])
  useEffect(() => { if (camOn && phase === 'work') coach.resetCount() }, [phase, idx, set, camOn])
  const reached = camOn && phase === 'work' && ((item?.reps && coach.live.reps >= item.reps) || (item?.holdSec && coach.live.holdSec >= holdTotal))
  const doneKey = useRef('')
  useEffect(() => {
    const k = `${idx}:${set}`
    if (reached && doneKey.current !== k) { doneKey.current = k; say('Set done', true); finishSet() }
  })

  // One clock drives every countdown.
  useEffect(() => {
    if (phase === 'done') return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [phase])

  // Auto-advance when a hold or a rest finishes.
  useEffect(() => {
    if (pausedAt !== null) return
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
    exit: () => { clearActive(); onExit() },
  }
  useEffect(() => {
    setWorkoutControls({ status: () => api.current.status(), doneSet: () => api.current.doneSet(), skip: () => api.current.skip(), finish: () => api.current.finish(), exit: () => api.current.exit() })
    return () => setWorkoutControls(null)
  }, [])

  function togglePause() {
    if (pausedAt === null) return setPausedAt(Date.now())
    phaseStart.current += Date.now() - pausedAt // the paused time doesn't count
    setPausedAt(null)
  }

  function exit() {
    if (done.current.length && !confirm(`Leave without saving? The ${done.current.length} set${done.current.length > 1 ? 's' : ''} you finished will not be recorded.`)) return
    clearActive()
    onExit()
  }

  function begin(p: Phase) {
    setPausedAt(null)
    phaseStart.current = Date.now()
    setNow(Date.now())
    setPhase(p)
  }

  function finishSet() {
    const activeSec = Math.round((Date.now() - phaseStart.current) / 1000)
    const counted = camOn ? coach.result() : null
    done.current.push({
      exerciseId: item.exerciseId, activeSec,
      reps: counted && item.reps ? counted.reps : item.reps ?? 0,
      holdSec: item.holdSec ? (counted ? counted.holdSec ?? 0 : Math.min(activeSec, holdTotal)) : undefined,
      ...(counted && { formScore: counted.formScore, cues: counted.cues }),
    })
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
    clearActive()
    coach.stop()
    const sets = done.current
    if (!sets.length) return setSaved('No sets completed, so nothing was saved.')
    const calories = sets.reduce((t, s) => t + kcal(findExercise(s.exerciseId)?.met ?? 3, weightKg, s.activeSec), 0)
    upsert('sessions', {
      id: newId(), date: today(), startedAt: startedAt.current.toISOString(),
      durationSec: Math.round((Date.now() - startedAt.current.getTime()) / 1000), source: 'player', workoutId,
      sets: sets.map(({ exerciseId, reps, holdSec, formScore, cues }) => ({ exerciseId, reps, holdSec, formScore, cues })),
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

  const side = useCam ? 0 : 12 // in the camera layout the right-hand card lines up with the top of the camera
  return (
    <section>
      <div style={{ ...row, justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        <div style={row}>
          {<button type="button" onClick={togglePause} aria-pressed={pausedAt !== null}>{pausedAt === null ? '⏸ Pause' : '▶ Resume'}</button>}
          <button onClick={finish}>Finish and save</button>
        </div>
      </div>
      {pausedAt !== null && <p role="status" style={{ ...card, textAlign: 'center', fontWeight: 600 }}>Paused. Timers are stopped; tap Resume when you're ready.</p>}
      <p style={muted}>Exercise {idx + 1} of {items.length}</p>
      <progress value={idx} max={items.length} style={{ width: '100%' }} />
      <div style={{ ...row, margin: '10px 0' }}>
        <button type="button" className={useCam ? 'btn-soft' : 'btn-primary'} onClick={() => { if (useCam) coach.stop(); setUseCam(!useCam) }}>
          <Icon name="camera" size={16} /> {useCam ? 'Turn camera off' : 'Let the camera count for me'}
        </button>
        {useCam && <span style={muted}>Sets end by themselves when you reach the target.</span>}
      </div>
      {/* With the camera on: camera in the middle, the exercise and its steps on the right (below it on phones). */}
      <div className={useCam ? 'player-layout' : undefined}>
      {useCam && (
        <div className="player-camera">
          <CoachView coach={coach} goal={{ reps: item.reps, holdSec: item.holdSec && holdTotal }} setupTip={setupTip(item.exerciseId)}
            banner={phase === 'rest' ? `Rest ${left} s${nextEx ? `\nNext: ${nextEx.name}` : ''}` : undefined} />
          {coach.error && <p role="alert" style={{ color: '#dc2626' }}>{coach.error}</p>}
        </div>
      )}

      <div className={useCam ? 'player-side' : undefined}>
      {phase === 'rest' ? (
        <div style={{ ...card, textAlign: 'center', marginTop: side }}>
          <h3>Rest</h3>
          <div style={{ fontSize: 56, fontWeight: 700 }} aria-live="polite">{left}s</div>
          {nextEx && <p>Next: <b>{nextEx.name}</b></p>}
          <button onClick={next}>Skip rest</button>
        </div>
      ) : (
        <div style={{ ...card, marginTop: side }}>
          <h3 style={{ marginTop: 0 }}>{ex.name}</h3>
          {ex.gifUrl && <div className="exercise-figure"><ExerciseGif url={ex.gifUrl} name={ex.name} icon={ex.kind === 'yoga' ? 'yoga' : 'dumbbell'} /></div>}
          <p style={{ fontSize: 22 }}>Set {set} of {item.sets}: <b>{target}</b></p>
          {camOn ? (
            <button onClick={finishSet}>✓ Set done</button>
          ) : item.holdSec ? (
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
          <details style={{ marginTop: 12 }} open={useCam}>
            <summary>How to do it</summary>
            <ol>{ex.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            {ex.tips.length > 0 && <p><b>Tips:</b> {ex.tips.join(' ')}</p>}
            <p style={muted}><b>Safety:</b> {ex.safety[0]}</p>
          </details>
        </div>
      )}
      </div>
      </div>
      <button onClick={exit} style={{ marginTop: 12 }}>Exit without saving</button>
    </section>
  )
}
