// Routine planner (synopsis 5.2): weekly plan, custom workouts, and ready-made multi-day programs.
import { useState } from 'react'
import type { Weekday, Workout, WorkoutItem } from '../types'
import { findExercise, itemFor, LIBRARY, PROGRAMS, type Program } from '../lib/library'
import { useRemote } from '../lib/useRemote'
import { newId, remove, upsert, useStore } from '../lib/store'
import { estimateMinutes, todayWeekday, WEEKDAYS } from '../lib/workout'
import { card, chip, grid, muted, row } from './ui'

interface Props { onStart: (title: string, items: WorkoutItem[], workoutId?: string) => void }

const exName = (id: string) => findExercise(id)?.name ?? id
// Which weekdays a whole program fills when added to the week.
const programDays = (p: Program): Weekday[] => (p.days.length === 3 ? ['Mon', 'Wed', 'Fri'] : [...WEEKDAYS].slice(0, p.days.length))

export default function RoutinePlanner({ onStart }: Props) {
  const workouts = useStore('workouts')
  const [editing, setEditing] = useState<Workout | null>(null)
  const [openProgram, setOpenProgram] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const today = todayWeekday()

  function saveProgram(p: Program, dayIndex?: number) {
    const days = programDays(p)
    p.days.forEach((d, i) => {
      if ((dayIndex !== undefined && i !== dayIndex) || !d.items.length) return
      upsert('workouts', { id: newId(), name: p.days.length > 1 ? `${p.name}: ${d.label}` : p.name, items: d.items, days: dayIndex === undefined ? [days[i]] : [] })
    })
    setMsg(dayIndex === undefined ? `Added "${p.name}" to your week.` : 'Saved to My workouts.')
  }

  const toggleDay = (w: Workout, d: Weekday) =>
    upsert('workouts', { ...w, days: w.days?.includes(d) ? w.days.filter((x) => x !== d) : [...(w.days ?? []), d] })

  if (editing) return <Builder initial={editing} onDone={() => setEditing(null)} />

  return (
    <div>
      <h3>This week</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
        {WEEKDAYS.map((d) => {
          const planned = workouts.filter((w) => w.days?.includes(d))
          return (
            <div key={d} style={{ ...card, padding: 8, minHeight: 70, borderColor: d === today ? '#16a34a' : undefined }}>
              <b>{d}</b>
              {planned.length ? planned.map((w) => (
                <button key={w.id} onClick={() => onStart(w.name, w.items, w.id)} style={{ display: 'block', fontSize: 12, marginTop: 4, width: '100%' }}>
                  ▶ {w.name}
                </button>
              )) : <div style={{ ...muted, fontSize: 12 }}>Rest</div>}
            </div>
          )
        })}
      </div>

      <div style={{ ...row, justifyContent: 'space-between', marginTop: 20 }}>
        <h3 style={{ margin: 0 }}>My workouts</h3>
        <button onClick={() => setEditing({ id: newId(), name: 'My workout', items: [], days: [] })}>+ New workout</button>
      </div>
      {!workouts.length && <p style={muted}>No workouts yet. Build one, or add a ready-made program below.</p>}
      <div style={{ ...grid, marginTop: 8 }}>
        {workouts.map((w) => (
          <div key={w.id} style={card}>
            <b>{w.name}</b>
            <div style={muted}>{w.items.length} exercises · ≈ {estimateMinutes(w.items)} min</div>
            <div style={{ ...row, margin: '6px 0', gap: 4 }}>
              {WEEKDAYS.map((d) => (
                <label key={d} style={{ fontSize: 12 }}>
                  <input type="checkbox" checked={!!w.days?.includes(d)} onChange={() => toggleDay(w, d)} />{d}
                </label>
              ))}
            </div>
            <div style={row}>
              <button onClick={() => onStart(w.name, w.items, w.id)} disabled={!w.items.length}>▶ Start</button>
              <button onClick={() => setEditing(w)}>Edit</button>
              <button onClick={() => confirm(`Delete "${w.name}"?`) && remove('workouts', w.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      <h3 style={{ marginTop: 20 }}>Ready-made programs</h3>
      {msg && <p role="status">{msg}</p>}
      <div style={{ display: 'grid', gap: 10 }}>
        {PROGRAMS.map((p) => (
          <div key={p.id} style={card}>
            <div style={{ ...row, justifyContent: 'space-between' }}>
              <div>
                <b>{p.name}</b> <span style={chip}>{p.days.length} {p.days.length > 1 ? 'days' : 'session'}</span>
                <div style={muted}>{p.description}</div>
              </div>
              <div style={row}>
                <button onClick={() => setOpenProgram(openProgram === p.id ? null : p.id)}>{openProgram === p.id ? 'Hide' : 'View'}</button>
                {p.days.length > 1 && <button onClick={() => saveProgram(p)}>Add to my week</button>}
              </div>
            </div>
            {openProgram === p.id && p.days.map((d, i) => (
              <div key={i} style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(127,127,127,.2)' }}>
                <div style={{ ...row, justifyContent: 'space-between' }}>
                  <b>{d.label}</b>
                  {d.items.length > 0 && (
                    <div style={row}>
                      <span style={muted}>≈ {estimateMinutes(d.items)} min</span>
                      <button onClick={() => onStart(`${p.name}: ${d.label}`, d.items)}>▶ Start</button>
                      <button onClick={() => saveProgram(p, i)}>Save</button>
                    </div>
                  )}
                </div>
                <div style={muted}>
                  {d.items.length ? d.items.map((it) => `${exName(it.exerciseId)} ${it.sets}×${it.reps ?? `${it.holdSec}s`}`).join(' · ') : 'Rest day: walk and relax.'}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Create or edit a custom workout: pick exercises, sets, reps or hold time, rest and weekdays. */
function Builder({ initial, onDone }: { initial: Workout; onDone: () => void }) {
  const [w, setW] = useState<Workout>(initial)
  const [pick, setPick] = useState(LIBRARY[0].id)
  useRemote(w.items.map((i) => i.exerciseId))
  const setItem = (i: number, patch: Partial<WorkoutItem>) => setW({ ...w, items: w.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) })
  const num = (v: string) => Math.max(0, Math.round(Number(v) || 0))

  return (
    <div>
      <h3>{initial.items.length ? 'Edit workout' : 'New workout'}</h3>
      <label>Name <input value={w.name} onChange={(e) => setW({ ...w, name: e.target.value })} /></label>
      <div style={{ ...row, margin: '10px 0' }}>
        {WEEKDAYS.map((d) => (
          <label key={d}>
            <input type="checkbox" checked={!!w.days?.includes(d)}
              onChange={() => setW({ ...w, days: w.days?.includes(d) ? w.days.filter((x) => x !== d) : [...(w.days ?? []), d] })} /> {d}
          </label>
        ))}
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr><th align="left">Exercise</th><th>Sets</th><th>Reps</th><th>Hold (s)</th><th>Rest (s)</th><th /></tr></thead>
        <tbody>
          {w.items.map((it, i) => (
            <tr key={i}>
              <td>{exName(it.exerciseId)}</td>
              <td><input type="number" min={1} value={it.sets} onChange={(e) => setItem(i, { sets: Math.max(1, num(e.target.value)) })} style={{ width: 56 }} aria-label="Sets" /></td>
              <td><input type="number" min={0} value={it.reps ?? ''} onChange={(e) => setItem(i, { reps: num(e.target.value) || undefined, holdSec: undefined })} style={{ width: 56 }} aria-label="Reps" /></td>
              <td><input type="number" min={0} value={it.holdSec ?? ''} onChange={(e) => setItem(i, { holdSec: num(e.target.value) || undefined, reps: undefined })} style={{ width: 56 }} aria-label="Hold seconds" /></td>
              <td><input type="number" min={0} value={it.restSec} onChange={(e) => setItem(i, { restSec: num(e.target.value) })} style={{ width: 56 }} aria-label="Rest seconds" /></td>
              <td><button onClick={() => setW({ ...w, items: w.items.filter((_, j) => j !== i) })} aria-label="Remove">✕</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ ...row, margin: '10px 0' }}>
        <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Exercise to add">
          <optgroup label="Workouts">{LIBRARY.filter((e) => e.kind === 'exercise').map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>
          <optgroup label="Yoga">{LIBRARY.filter((e) => e.kind === 'yoga').map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>
        </select>
        <button onClick={() => setW({ ...w, items: [...w.items, itemFor(findExercise(pick)!)] })}>+ Add exercise</button>
      </div>
      <p style={muted}>To add one of the 1,500 library exercises, save this workout, then open the exercise in Library and choose this workout.</p>
      <p style={muted}>≈ {estimateMinutes(w.items)} minutes</p>
      <div style={row}>
        <button disabled={!w.items.length || !w.name.trim() || w.items.some((it) => !it.reps && !it.holdSec)}
          onClick={() => { upsert('workouts', { ...w, name: w.name.trim() }); onDone() }}>Save</button>
        <button onClick={onDone}>Cancel</button>
      </div>
    </div>
  )
}
