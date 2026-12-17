// Exercise detail (synopsis 5.2): steps, form cues, mistakes, safety notes, benefits, muscles, prescription, MET.
import { useState } from 'react'
import type { WorkoutItem } from '../types'
import { findExercise, GENERAL_SAFETY, itemFor, MUSCLES } from '../lib/library'
import { get, newId, upsert, useStore } from '../lib/store'
import { kcal } from '../lib/workout'
import { DEMOS, embedUrl, searchUrl, thumbnailUrl, watchUrl } from '../lib/demos'
import { card, chip, muted, row } from './ui'

const muscleName = (id: string) => MUSCLES.find((m) => m.id === id)?.label ?? id

/** Real-person demo: the video's own photo until tapped, then the YouTube player (privacy-enhanced). */
function DemoVideo({ id, name }: { id: string; name: string }) {
  const demo = DEMOS[id]
  const [playing, setPlaying] = useState(false)
  const more = (
    <a href={searchUrl(name)} target="_blank" rel="noreferrer">
      {demo ? 'More demos on YouTube ↗' : '▶ Watch real demos on YouTube ↗'}
    </a>
  )
  if (!demo) return <p style={{ marginTop: 0 }}>{more}</p>

  const frame = {
    position: 'relative' as const, width: '100%', maxWidth: 640, aspectRatio: '16 / 9',
    borderRadius: 12, overflow: 'hidden', background: '#000',
  }
  return (
    <figure style={{ margin: '0 0 12px' }}>
      <div style={frame}>
        {playing ? (
          <iframe
            src={embedUrl(demo.video)}
            title={`${name} demo video by ${demo.channel}`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
          />
        ) : (
          <button
            onClick={() => setPlaying(true)}
            aria-label={`Play ${name} demo video`}
            style={{ position: 'absolute', inset: 0, padding: 0, border: 0, background: 'none', cursor: 'pointer' }}
          >
            <img
              src={thumbnailUrl(demo.video)}
              alt={`${name} demonstrated by ${demo.channel}`}
              loading="lazy"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
            <span
              aria-hidden
              style={{
                position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)',
                width: 64, height: 64, borderRadius: '50%', background: 'rgba(0,0,0,.65)', color: '#fff',
                display: 'grid', placeItems: 'center', fontSize: 28,
              }}
            >
              ▶
            </span>
          </button>
        )}
      </div>
      <figcaption style={{ ...muted, marginTop: 6 }}>
        Demo by <a href={watchUrl(demo.video)} target="_blank" rel="noreferrer">{demo.channel} on YouTube</a> · {more}
      </figcaption>
    </figure>
  )
}

interface Props {
  id: string
  onBack: () => void
  onStart: (title: string, items: WorkoutItem[]) => void
  onCoach: (id: string) => void
}

export default function ExerciseDetail({ id, onBack, onStart, onCoach }: Props) {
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
        <span style={chip}>{e.difficulty}</span>
        <span style={chip}>{e.equipment.join(', ')}</span>
        {e.hasFormCoach && <span style={chip}>AI coach</span>}
      </div>

      <DemoVideo key={e.id} id={e.id} name={e.name} />

      <div style={{ ...card, marginBottom: 12 }}>
        <div><b>Suggested:</b> {rxText}</div>
        {e.primary.length > 0 && <div><b>Main muscles:</b> {e.primary.map(muscleName).join(', ')}</div>}
        {e.secondary.length > 0 && <div><b>Also works:</b> {e.secondary.map(muscleName).join(', ')}</div>}
        <div style={muted}>
          ≈ {Math.round(kcal(e.met, weightKg, 600))} kcal per 10 minutes at {weightKg} kg (MET {e.met}, Compendium {e.metCode})
        </div>
      </div>

      <div style={{ ...row, marginBottom: 12 }}>
        <button onClick={() => onStart(e.name, [itemFor(e)])}>▶ Start with timer</button>
        {e.hasFormCoach && <button onClick={() => onCoach(e.id)}>📷 Practise with AI coach</button>}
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
