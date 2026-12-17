// Workouts, Yoga and Routines (synopsis 5.2): library, exercise details, routine planner and guided player.
// Routes: /workouts → <Workouts />, /yoga → <Workouts tab="yoga" />, /routines → <Workouts tab="routines" />.
import { useState } from 'react'
import type { WorkoutItem } from '../types'
import ExerciseDetail from '../components/ExerciseDetail'
import ExploreList from '../components/ExploreList'
import RoutinePlanner from '../components/RoutinePlanner'
import WorkoutPlayer from '../components/WorkoutPlayer'
import { page } from '../components/ui'
import VisionCoach from './VisionCoach'

type Tab = 'exercise' | 'yoga' | 'routines'
type View =
  | { name: 'list' }
  | { name: 'detail'; id: string }
  | { name: 'player'; title: string; items: WorkoutItem[]; workoutId?: string }
  | { name: 'coach'; id: string }

const TABS: { id: Tab; label: string }[] = [
  { id: 'exercise', label: 'Exercises' },
  { id: 'yoga', label: 'Yoga' },
  { id: 'routines', label: 'Routines' },
]

export default function Workouts({ tab: initial = 'exercise' }: { tab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initial)
  const [view, setView] = useState<View>({ name: 'list' })
  const back = () => setView({ name: 'list' })
  const start = (title: string, items: WorkoutItem[], workoutId?: string) => setView({ name: 'player', title, items, workoutId })

  if (view.name === 'player') return <div style={page}><WorkoutPlayer {...view} onExit={back} /></div>
  if (view.name === 'coach')
    return (
      <div style={page}>
        <button type="button" onClick={() => setView({ name: 'detail', id: view.id })}>← Back</button>
        <VisionCoach exerciseId={view.id} />
      </div>
    )

  return (
    <div style={page}>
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
          {tab === 'routines' ? <RoutinePlanner onStart={start} /> : <ExploreList kind={tab} onOpen={(id) => setView({ name: 'detail', id })} />}
        </>
      )}
    </div>
  )
}
