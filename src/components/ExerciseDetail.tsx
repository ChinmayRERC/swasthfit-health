// Exercise detail (synopsis 5.2): steps, form cues, mistakes, safety notes, benefits, muscles, prescription, MET.
import { useState } from 'react'
import type { WorkoutItem } from '../types'
import { findExercise, GENERAL_SAFETY, itemFor, MUSCLES, needsLoading } from '../lib/library'
import { useRemote } from '../lib/useRemote'
import { get, newId, upsert, useStore } from '../lib/store'
import { kcal } from '../lib/workout'
import ExerciseGif from './ExerciseGif'
import { card, chip, muted, row } from './ui'

const muscleName = (id: string) => MUSCLES.find((m) => m.id === id)?.label ?? id

interface Props {
  id: string
  onBack: () => void
  onStart: (title: string, items: WorkoutItem[]) => void
  onCoach: (id: string) => void
}

export default function ExerciseDetail({ id, onBack, onStart, onCoach }: Props) {
  useRemote([id])
  const e = findExercise(id)
  const weightKg = useStore('profile')?.weightKg ?? 65
  const workouts = useStore('workouts')
  const [target, setTarget] = useState('new')
  const [added, setAdded] = useState('')
  if (!e) return <p>Exercise not found. <button onClick={onBack}>Back</button></p>

  const rx = e.rx
  const amount = rx.reps ? `${rx.reps} ${e.category === 'pranayama' ? 'rounds' : 'reps'}` : `${rx.holdSec} s`
  const rxText = `${rx.sets} × ${amount}${rx.perSide ? ' each side' : ''}${rx.restSec ? `, rest ${rx.restSec} s` : ''}`

  function addToWorkout() {
    const item = itemFor(e!)
    if (target === 'new') {
      upsert('workouts', { id: newId(), name: `My workout ${get('workouts').length + 1}`, items: [item] })
      setAdded('Added to a new workout in Routines.')
    } else {
      const w = get('workouts').find((x) => x.id === target)!
      upsert('workouts', { ...w, items: [...w.items, item] })
      setAdded(`Added to "${w.name}".`)
    }
  }

  const list = (title: string, items: string[], ordered = false) =>
    items.length > 0 && (
      <section>
        <h3>{title}</h3>
        {ordered ? <ol>{items.map((s, i) => <li key={i}>{s}</li>)}</ol> : <ul>{items.map((s, i) => <li key={i}>{s}</li>)}</ul>}
      </section>
    )

  return (
    <article>
      <button onClick={onBack}>← Back</button>
      <h2 style={{ marginBottom: 4 }}>{e.name}</h2>
      <div style={{ ...row, marginBottom: 8 }}>
        <span style={chip}>{e.category}</span>
        {!e.source && <span style={chip}>{e.difficulty}</span>}
        {e.equipment.length > 0 && <span style={chip}>{e.source && e.equipment[0] === 'none' ? 'no equipment' : e.equipment.join(', ')}</span>}
        <span style={chip}>📷 {e.hasFormCoach ? 'Full form check' : 'Camera counts'}</span>
      </div>

      {needsLoading(id) && <p style={muted} role="status">Loading details. They need an internet connection.</p>}
      {(e.source || e.gifUrl) && !needsLoading(id) && (
        <figure className="exercise-figure">
          <ExerciseGif url={e.gifUrl} name={e.name} icon={e.kind === 'yoga' ? 'yoga' : 'dumbbell'} />
          <figcaption style={{ ...muted, fontSize: 12 }}>{e.source ? 'Animation: ExerciseDB' : e.primary.length > 0 && 'Red shows the main muscles; lighter red, the ones that help.'}</figcaption>
        </figure>
      )}

      <div style={{ ...card, marginBottom: 12 }}>
        <div><b>Suggested:</b> {rxText}</div>
        {e.primary.length > 0 && <div><b>Main muscles:</b> {e.primary.map(muscleName).join(', ')}</div>}
        {e.secondary.length > 0 && <div><b>Also works:</b> {e.secondary.map(muscleName).join(', ')}</div>}
        <div style={muted}>
          ≈ {Math.round(kcal(e.met, weightKg, 600))} kcal per 10 minutes at {weightKg} kg (MET {e.met}, Compendium {e.metCode})
        </div>
      </div>

      <div className="big-actions" style={{ marginTop: 0 }}>
        <button className="btn-primary" onClick={() => onCoach(e.id)}>📷 Coach me with camera</button>
        <button className="btn-soft" onClick={() => onStart(e.name, [itemFor(e)])}>▶ Start with timer</button>
      </div>
      <div style={{ ...row, marginBottom: 12 }}>
        <select value={target} onChange={(ev) => setTarget(ev.target.value)} aria-label="Add to workout">
          <option value="new">New workout</option>
          {workouts.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <button onClick={addToWorkout}>+ Add to workout</button>
        {added && <span role="status">{added}</span>}
      </div>

      {list('How to do it', e.steps, true)}
      {list('Form tips', e.tips)}
      {list('Common mistakes', e.mistakes)}
      <section style={{ ...card, borderColor: '#f59e0b', background: 'rgba(245,158,11,.08)' }}>
        <h3 style={{ marginTop: 0 }}>⚠ Safety</h3>
        <ul>{e.safety.map((s, i) => <li key={i}>{s}</li>)}</ul>
        <p style={{ ...muted, marginBottom: 0 }}>{GENERAL_SAFETY} This is general fitness guidance, not medical advice.</p>
      </section>
      {list('Benefits', e.benefits)}
      {(e.easier || e.harder) && (
        <section>
          <h3>Make it easier or harder</h3>
          {e.easier && <p><b>Easier:</b> {e.easier}</p>}
          {e.harder && <p><b>Harder:</b> {e.harder}</p>}
        </section>
      )}
    </article>
  )
}
