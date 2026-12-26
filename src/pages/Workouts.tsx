// Workouts, Yoga and Routines (synopsis 5.2): library, exercise details, routine planner and guided player.
// Routes: /workouts → <Workouts />, /yoga → <Workouts tab="yoga" />, /routines → <Workouts tab="routines" />.
// Deep links (used by the voice coach): ?exercise=<id> opens details, ?coach=<id> the form check,
// ?start=exercise:<id> | program:<programId>:<dayIndex> | workout:<savedWorkoutId> starts the guided player.
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { WorkoutItem } from '../types'
import { findExercise, itemFor, PROGRAMS } from '../lib/library'
import { get } from '../lib/store'
import { clearActive, loadActive, type ActiveWorkout } from '../lib/activeWorkout'
import ExerciseDetail from '../components/ExerciseDetail'
import ExerciseLibrary from '../components/ExerciseLibrary'
import ExploreList from '../components/ExploreList'
import RoutinePlanner from '../components/RoutinePlanner'
import WorkoutPlayer from '../components/WorkoutPlayer'
import { page } from '../components/ui'
import VisionCoach from './VisionCoach'

type Tab = 'library' | 'exercise' | 'yoga' | 'routines'
type View =
  | { name: 'list' }
  | { name: 'detail'; id: string }
  | { name: 'player'; title: string; items: WorkoutItem[]; workoutId?: string; camera?: boolean; resume?: ActiveWorkout }
  | { name: 'coach'; id: string }

const TABS: { id: Tab; label: string }[] = [
  { id: 'library', label: 'Exercises' },
  { id: 'exercise', label: 'Basics' },
  { id: 'yoga', label: 'Yoga' },
  { id: 'routines', label: 'Routines' },
]

/** Reads a deep link into a view, or null if the link names nothing that exists. */
function linkedView(p: URLSearchParams): View | null {
  const camera = p.get('camera') === '1'
  const ex = p.get('exercise') ?? p.get('coach')
  if (ex && findExercise(ex)) return p.has('coach') ? { name: 'coach', id: ex } : { name: 'detail', id: ex }
  const [type, id, day] = (p.get('start') ?? '').split(':')
  if (type === 'exercise') {
    const e = findExercise(id)
    return e ? { name: 'player', title: e.name, items: [itemFor(e)], camera } : null
  }
  if (type === 'program') {
    const prog = PROGRAMS.find((x) => x.id === id), d = prog?.days[Number(day) || 0]
    return prog && d ? { name: 'player', title: `${prog.name}: ${d.label}`, items: d.items, camera } : null
  }
  if (type === 'workout') {
    const w = get('workouts').find((x) => x.id === id)
    return w?.items.length ? { name: 'player', title: w.name, items: w.items, workoutId: w.id, camera } : null
  }
  return null
}

export default function Workouts({ tab: initial = 'library' }: { tab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initial)
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState<View>(() => linkedView(params) ?? { name: 'list' })
  const [openLog] = useState(() => params.get('log') === '1') // from Today: "Log a workout"
  useEffect(() => setTab(initial), [initial]) // /workouts ↔ /yoga ↔ /routines reuse this component
  useEffect(() => {
    const v = linkedView(params)
    if (v) setView(v)
    if (params.size) setParams({}, { replace: true }) // consume the link so in-page navigation is not overridden
  }, [params, setParams])
  // A workout interrupted by a refresh or the app closing can be picked up again.
  const [interrupted, setInterrupted] = useState(() => (view.name === 'player' ? null : loadActive()))
  const back = () => setView({ name: 'list' })
  const start = (title: string, items: WorkoutItem[], workoutId?: string, camera?: boolean) => setView({ name: 'player', title, items, workoutId, camera })

  if (view.name === 'player') return <div style={page}><WorkoutPlayer {...view} onExit={back} /></div>
  const resumeBanner = interrupted && (
    <div role="region" aria-label="Unfinished workout" className="resume-banner">
      <span><b>Unfinished workout:</b> {interrupted.title} ({interrupted.done.length} set{interrupted.done.length === 1 ? '' : 's'} done)</span>
      <span style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="btn-primary" onClick={() => { setInterrupted(null); setView({ name: 'player', title: interrupted.title, items: interrupted.items, workoutId: interrupted.workoutId, resume: interrupted }) }}>Resume</button>
        <button type="button" onClick={() => { if (confirm('Discard this unfinished workout? Its sets will not be saved.')) { clearActive(); setInterrupted(null) } }}>Discard</button>
      </span>
    </div>
  )
  if (view.name === 'coach')
    return (
      <div style={page}>
        <button type="button" onClick={() => setView({ name: 'detail', id: view.id })}>← Back</button>
        <VisionCoach exerciseId={view.id} />
      </div>
    )

  return (
    <div style={page}>
      {resumeBanner}
      {view.name === 'detail' ? (
        <ExerciseDetail id={view.id} onBack={back} onStart={start} onCoach={(id) => setView({ name: 'coach', id })} />
      ) : (
        <>
          <header className="page-header"><div><p className="eyebrow">Move</p><h1>Workouts</h1></div></header>
          <div role="tablist" aria-label="Library">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          {tab === 'routines' ? <RoutinePlanner onStart={start} openLog={openLog} />
            : tab === 'library' ? <ExerciseLibrary onOpen={(id) => setView({ name: 'detail', id })} />
              : <ExploreList key={tab} kind={tab} onOpen={(id) => setView({ name: 'detail', id })} />}
        </>
      )}
    </div>
  )
}
