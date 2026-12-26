// Routines (synopsis 5.2): today's plan first, a tappable week, your routines as picture cards, a picture-based
// builder, logging a workout you did on your own, and picture "starting points" for people who don't know where to begin.
import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Profile, Session, Weekday, Workout, WorkoutItem } from '../types'
import { findExercise, itemFor, PROGRAMS, type Program } from '../lib/library'
import { useRemote } from '../lib/useRemote'
import { newId, remove, today, upsert, useStore } from '../lib/store'
import { estimateMinutes, kcal, todayWeekday, WEEKDAYS, workSec } from '../lib/workout'
import AiPlanner from './AiPlanner'
import ExerciseGif from './ExerciseGif'
import ExercisePicker from './ExercisePicker'
import Icon from './Icon'
import LogWorkout from './LogWorkout'
import StarterPicker, { programDays } from './StarterPicker'
import { Stepper, Thumbs } from './RoutineBits'
import { muted, row } from './ui'

interface Props { onStart: (title: string, items: WorkoutItem[], workoutId?: string, camera?: boolean) => void; openLog?: boolean }

type Panel = null | { kind: 'build'; workout: Workout } | { kind: 'log'; workout?: Workout } | { kind: 'program'; program: Program } | { kind: 'ai' }

export default function RoutinePlanner({ onStart, openLog }: Props) {
  const workouts = useStore('workouts')
  const sessions = useStore('sessions')
  const now = todayWeekday()
  const [day, setDay] = useState<Weekday>(now)
  const [panel, setPanel] = useState<Panel>(openLog ? { kind: 'log' } : null)
  const [msg, setMsg] = useState('')
  useRemote(workouts.flatMap((w) => w.items.map((i) => i.exerciseId)))

  const dates = weekDates()
  const todayKey = today()
  const onDay = (d: Weekday) => workouts.filter((w) => w.days?.includes(d))
  const toggleDay = (w: Workout, d: Weekday) => upsert('workouts', { ...w, days: w.days?.includes(d) ? w.days.filter((x) => x !== d) : [...(w.days ?? []), d] })
  /** Put a ready-made session on a day: reuse a saved routine with the same name rather than making a copy. */
  const planOn = (name: string, items: WorkoutItem[], d: Weekday) => {
    const same = workouts.find((w) => w.name === name)
    if (same) { if (!same.days?.includes(d)) toggleDay(same, d) }
    else upsert('workouts', { id: newId(), name, items, days: [d] })
    setMsg(`Added "${name}" to ${d === now ? 'today' : d}.`)
  }

  if (panel?.kind === 'build') return <Builder initial={panel.workout} onDone={(m) => { setPanel(null); if (m) setMsg(m) }} />
  if (panel?.kind === 'log') return <LogWorkout routine={panel.workout} onDone={(m) => { setPanel(null); if (m) setMsg(m) }} />
  if (panel?.kind === 'ai') return <AiPlanner onBack={() => setPanel(null)} onStart={onStart} onSaved={(m) => { setPanel(null); setMsg(m) }} />
  if (panel?.kind === 'program')
    return <ProgramView program={panel.program} onBack={() => setPanel(null)} onStart={onStart} onSaved={(m) => { setPanel(null); setMsg(m) }} />

  const planned = onDay(day)
  const date = dates[day]
  const past = date < todayKey
  const did = sessions.filter((x) => x.date === date)
  const weekDone = WEEKDAYS.filter((d) => sessions.some((x) => x.date === dates[d])).length
  const weekPlanned = WEEKDAYS.filter((d) => onDay(d).length).length
  const dayWord = day === now ? 'today' : day
  return (
    <div>
      {msg && <p className="tip" role="status">{msg} <button type="button" className="btn-link" onClick={() => setMsg('')}>OK</button></p>}

      {/* 1. The week: tap a day (or use the arrow keys) to see what you did or planned. */}
      <WeekStrip day={day} setDay={setDay} now={now} dates={dates} todayKey={todayKey} sessions={sessions} onDay={onDay} />

      {/* 2. That day: what you did, what's planned (start it, or take it off the day), or picks to start or plan. */}
      <section className="card today-card wk-plan" key={day}>
        <div className="section-title" style={{ marginTop: 0 }}>
          <h2>{day === now ? "Today's plan" : past ? `${day}, ${Number(date.slice(8))}` : `${day}'s plan`}</h2>
          <span className="wk-week">This week: <b>{weekDone}</b> done · <b>{weekPlanned}</b> planned</span>
        </div>
        {did.map((x) => <DoneRow key={x.id} s={x} name={workouts.find((w) => w.id === x.workoutId)?.name} />)}
        {!past && planned.map((w) => {
          const doneIt = did.some((x) => x.workoutId === w.id)
          return (
            <div key={w.id} className="plan-row">
              <Thumbs items={w.items} />
              <div style={{ flex: 1, minWidth: 160 }}>
                <b style={{ fontSize: 18 }}>{w.name}</b> {doneIt && <span className="chip">✓ Done</span>}
                <div style={muted}>{w.items.length} exercises · ≈ {estimateMinutes(w.items)} min</div>
              </div>
              <div style={row}>
                <button type="button" className={doneIt ? 'btn-soft' : 'btn-primary'} onClick={() => onStart(w.name, w.items, w.id)} disabled={!w.items.length}><Icon name="play" size={16} />{doneIt ? 'Again' : 'Start'}</button>
                <button type="button" className="btn-soft" onClick={() => onStart(w.name, w.items, w.id, true)} disabled={!w.items.length} title="The camera counts your reps"><Icon name="camera" size={16} />With camera</button>
                {day === now && !doneIt && <button type="button" onClick={() => setPanel({ kind: 'log', workout: w })} title="Did it on your own? Log it">✓ I did it</button>}
                <button type="button" className="btn-link" onClick={() => toggleDay(w, day)}>Take off {dayWord}</button>
              </div>
            </div>
          )
        })}
        {past && !did.length && <p style={{ margin: 0, ...muted }}>{planned.length ? `Planned: ${planned.map((w) => w.name).join(', ')}. Not logged.` : 'Rest day.'}</p>}
        {!past && (
          <Picks day={day} now={now} planned={planned} workouts={workouts} onStart={onStart} toggleDay={toggleDay} planOn={planOn} />
        )}
      </section>

      {/* 3. Let the AI plan the week. */}
      <button type="button" className="ai-cta" onClick={() => setPanel({ kind: 'ai' })}>
        <span className="ai-cta-icon" aria-hidden="true"><Icon name="spark" size={22} /></span>
        <span><b>Plan my week with AI</b><span>Tap your goal, days and time. It picks from 170+ exercises and yoga poses.</span></span>
        <Icon name="chev" size={18} />
      </button>

      {/* 4. The two things people do most. */}
      <div className="big-actions">
        <button type="button" className="btn-primary" onClick={() => setPanel({ kind: 'build', workout: { id: newId(), name: '', items: [], days: [day] } })}><Icon name="plus" size={18} />Make my own routine</button>
        <button type="button" className="btn-soft" onClick={() => setPanel({ kind: 'log' })}><Icon name="check" size={18} />Log a workout I did</button>
      </div>

      {/* 5. Saved routines. */}
      {workouts.length > 0 && (
        <>
          <div className="section-title"><h2>My routines</h2></div>
          <div className="routine-grid">
            {workouts.map((w) => (
              <article key={w.id} className="card routine-card">
                <Thumbs items={w.items} size={72} />
                <b style={{ fontSize: 17 }}>{w.name}</b>
                <span style={muted}>{w.items.length} exercises · ≈ {estimateMinutes(w.items)} min</span>
                <div className="day-chips" aria-label="Days">
                  {WEEKDAYS.map((d) => <button key={d} type="button" aria-pressed={!!w.days?.includes(d)} onClick={() => toggleDay(w, d)}>{d[0]}{d === 'Thu' || d === 'Sun' ? d[1] : ''}</button>)}
                </div>
                <div style={row}>
                  <button type="button" className="btn-primary" onClick={() => onStart(w.name, w.items, w.id)} disabled={!w.items.length}><Icon name="play" size={16} />Start</button>
                  <button type="button" onClick={() => setPanel({ kind: 'build', workout: w })}><Icon name="edit" size={16} />Edit</button>
                  <button type="button" onClick={() => setPanel({ kind: 'log', workout: w })}>✓ Did it</button>
                  <button type="button" className="btn-link" aria-label={`Delete ${w.name}`} onClick={() => confirm(`Delete "${w.name}"?`) && remove('workouts', w.id)}><Icon name="trash" size={16} /></button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {/* 6. Not sure where to start? Pictures. */}
      <StarterPicker onOpen={(p) => setPanel({ kind: 'program', program: p })} />
    </div>
  )
}

/** This week's dates, Monday first, as YYYY-MM-DD. */
function weekDates(): Record<Weekday, string> {
  const mon = new Date()
  mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7))
  return Object.fromEntries(WEEKDAYS.map((d, i) => [d, today(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i))])) as Record<Weekday, string>
}

/** Seven day cards: date, and a mark for done (tick), planned (a dot per routine), missed (hollow dot) or rest. */
function WeekStrip({ day, setDay, now, dates, todayKey, sessions, onDay }: {
  day: Weekday; setDay: (d: Weekday) => void; now: Weekday; dates: Record<Weekday, string>; todayKey: string; sessions: Session[]; onDay: (d: Weekday) => Workout[]
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const onKey = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!by) return
    e.preventDefault()
    const i = (WEEKDAYS.indexOf(day) + by + 7) % 7
    setDay(WEEKDAYS[i])
    refs.current[i]?.focus()
  }
  return (
    <div className="week-strip" role="group" aria-label="This week" onKeyDown={onKey}>
      {WEEKDAYS.map((d, i) => {
        const n = onDay(d).length
        const done = sessions.filter((s) => s.date === dates[d]).length
        const past = dates[d] < todayKey
        const state = done ? 'done' : n ? (past ? 'missed' : 'planned') : 'rest'
        const say = done ? `${done} done` : n ? `${n} planned${past ? ', not logged' : ''}` : 'rest'
        return (
          <button key={d} ref={(el) => { refs.current[i] = el }} type="button" aria-pressed={d === day} tabIndex={d === day ? 0 : -1}
            onClick={() => setDay(d)} className={`is-${state}${d === now ? ' is-today' : ''}${past ? ' is-past' : ''}`} aria-label={`${d === now ? 'Today' : d} ${Number(dates[d].slice(8))}: ${say}`}>
            <span className="wk-name">{d === now ? 'Today' : d}</span>
            <b className="wk-date">{Number(dates[d].slice(8))}</b>
            <span className="wk-mark" aria-hidden="true">
              {state === 'done' ? <Icon name="check" size={13} /> : state === 'rest' ? <Icon name="moon" size={13} /> : Array.from({ length: Math.min(n, 3) }, (_, k) => <i key={k} />)}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function DoneRow({ s, name: routine }: { s: Session; name?: string }) {
  const name = s.title || routine || (s.sets[0] && findExercise(s.sets[0].exerciseId)?.name) || 'Workout'
  return (
    <div className="wk-done-row">
      <span className="wk-tick" aria-hidden="true"><Icon name="check" size={16} /></span>
      <div><b>{name}</b><div style={muted}>{Math.max(1, Math.round(s.durationSec / 60))} min · {Math.round(s.caloriesBurned)} kcal{s.source === 'vision-coach' ? ' · camera' : s.source === 'manual' ? ' · logged' : ''}</div></div>
    </div>
  )
}

/** Ready-made sessions that suit the person; the beginner week offers the matching day of its 7-day plan. */
function readyMade(profile: Profile | null, d: Weekday) {
  const take = (id: string, title: string, i = 0) => {
    const p = PROGRAMS.find((x) => x.id === id)
    const day = p?.days[i]
    return p && day?.items.length ? { key: `${id}:${i}`, title, name: p.days.length > 1 ? `${p.name}: ${day.label}` : p.name, items: day.items } : null
  }
  const i = WEEKDAYS.indexOf(d)
  const beginnerDay = PROGRAMS.find((x) => x.id === 'beginner-7-day')?.days[i]
  const first = profile?.level === 'beginner' && beginnerDay && !/rest/i.test(beginnerDay.label) ? take('beginner-7-day', `Beginner week: ${PROGRAMS.find((x) => x.id === 'beginner-7-day')?.days[i]?.label.replace(/^Day \d+: /, '') ?? 'today'}`, i) : null
  return [first, take('hiit-20', '20-minute fat burn'), take('morning-yoga', 'Morning yoga flow'), take('desk-break', 'Desk stretch break')]
    .filter((x): x is NonNullable<typeof x> => !!x).slice(0, 3)
}

/** Under the day's plan: tap a picture card to start it now or put it on this day; your own routines can be added too. */
function Picks({ day, now, planned, workouts, onStart, toggleDay, planOn }: {
  day: Weekday; now: Weekday; planned: Workout[]; workouts: Workout[]; onStart: Props['onStart']
  toggleDay: (w: Workout, d: Weekday) => void; planOn: (name: string, items: WorkoutItem[], d: Weekday) => void
}) {
  const profile = useStore('profile')
  const [open, setOpen] = useState('')
  const dayWord = day === now ? 'today' : day
  const mine = workouts.filter((w) => !planned.includes(w) && w.items.length)
  const picks = readyMade(profile, day).filter((p) => !planned.some((w) => w.name === p.name))
  if (!mine.length && !picks.length) return null
  return (
    <div className="wk-picks-wrap">
      <p className="wk-picks-title">{planned.length ? `Add more to ${dayWord}` : day === now ? 'Nothing planned for today. Tap one to start or plan it:' : `Nothing planned for ${day} yet. Tap one to plan it:`}</p>
      <div className="wk-picks">
        {mine.map((w) => (
          <div key={w.id} className="wk-pick">
            <Thumbs items={w.items} size={48} />
            <b>{w.name}</b>
            <span style={muted}>Yours · ≈ {estimateMinutes(w.items)} min</span>
            <div className="wk-pick-actions"><button type="button" className="btn-soft" onClick={() => toggleDay(w, day)}><Icon name="plus" size={16} />Add to {dayWord}</button></div>
          </div>
        ))}
        {picks.map((p) => {
          const on = open === p.key
          return (
            <div key={p.key} className={`wk-pick${on ? ' is-open' : ''}`}>
              <button type="button" className="wk-pick-main" aria-expanded={on} onClick={() => setOpen(on ? '' : p.key)}>
                <Thumbs items={p.items} size={48} />
                <b>{p.title}</b>
                <span style={muted}>≈ {estimateMinutes(p.items)} min · {p.items.length} {p.items.length === 1 ? 'exercise' : 'exercises'}</span>
              </button>
              {on && (
                <div className="wk-pick-actions">
                  <button type="button" className="btn-primary" onClick={() => onStart(p.name, p.items)}><Icon name="play" size={16} />Start now</button>
                  <button type="button" className="btn-soft" onClick={() => onStart(p.name, p.items, undefined, true)}><Icon name="camera" size={16} />With camera</button>
                  <button type="button" onClick={() => planOn(p.name, p.items, day)}><Icon name="cal" size={16} />Plan for {dayWord}</button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** A ready-made program: pictures of each day, start any day now, or add it all to the week. */
function ProgramView({ program: p, onBack, onStart, onSaved }: { program: Program; onBack: () => void; onStart: Props['onStart']; onSaved: (m: string) => void }) {
  const days = programDays(p)
  function save(only?: number) {
    p.days.forEach((d, i) => {
      if ((only !== undefined && i !== only) || !d.items.length) return
      upsert('workouts', { id: newId(), name: p.days.length > 1 ? `${p.name}: ${d.label}` : p.name, items: d.items, days: only === undefined ? [days[i]] : [] })
    })
    onSaved(only === undefined ? `Added "${p.name}" to your week. Each day's workout is on the right day.` : 'Saved to My routines.')
  }
  return (
    <div>
      <button type="button" onClick={onBack}>← Back</button>
      <h2 style={{ marginBottom: 4 }}>{p.name}</h2>
      <p style={muted}>{p.description}</p>
      <div className="big-actions">
        <button type="button" className="btn-primary" onClick={() => save()}>{p.days.length > 1 ? 'Add the whole plan to my week' : 'Save to my routines'}</button>
      </div>
      {p.days.map((d, i) => (
        <section key={i} className="card" style={{ marginBottom: 10 }}>
          <div className="section-title" style={{ marginTop: 0 }}>
            <div><b>{d.label}</b>{p.days.length > 1 && <span style={muted}> · {days[i]}</span>}<div style={muted}>{d.items.length ? `${d.items.length} exercises · ≈ ${estimateMinutes(d.items)} min` : 'Rest day: walk and relax.'}</div></div>
            {d.items.length > 0 && (
              <div style={row}>
                <button type="button" className="btn-primary" onClick={() => onStart(`${p.name}: ${d.label}`, d.items)}><Icon name="play" size={16} />Start</button>
                <button type="button" className="btn-soft" onClick={() => onStart(`${p.name}: ${d.label}`, d.items, undefined, true)}><Icon name="camera" size={16} />With camera</button>
                {p.days.length > 1 && <button type="button" onClick={() => save(i)}>Save this day</button>}
              </div>
            )}
          </div>
          {d.items.length > 0 && <ItemStrip items={d.items} />}
        </section>
      ))}
    </div>
  )
}

/** A scrolling row of exercise pictures with their sets × reps. */
function ItemStrip({ items }: { items: WorkoutItem[] }) {
  return (
    <div className="item-strip">
      {items.map((it, i) => {
        const e = findExercise(it.exerciseId)
        return e && (
          <figure key={i}>
            <ExerciseGif url={e.gifUrl} name={e.name} icon={e.kind === 'yoga' ? 'yoga' : 'dumbbell'} />
            <figcaption><b>{e.name}</b><span>{it.sets} × {it.reps ? `${it.reps}` : `${it.holdSec} s`}</span></figcaption>
          </figure>
        )
      })}
    </div>
  )
}

/** Make or change a routine: add exercises by picture, set sets and reps with + and −, pick days. */
function Builder({ initial, onDone }: { initial: Workout; onDone: (msg?: string) => void }) {
  const [w, setW] = useState<Workout>(initial)
  const [adding, setAdding] = useState(!initial.items.length)
  const weightKg = useStore('profile')?.weightKg ?? 65
  useRemote(w.items.map((i) => i.exerciseId))
  const setItem = (i: number, patch: Partial<WorkoutItem>) => setW({ ...w, items: w.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) })
  const move = (i: number, by: number) => {
    const items = [...w.items], j = i + by
    if (j < 0 || j >= items.length) return
    ;[items[i], items[j]] = [items[j], items[i]]
    setW({ ...w, items })
  }
  const ids = w.items.map((i) => i.exerciseId)
  const kcalTotal = useMemo(() => w.items.reduce((t, it) => t + kcal(findExercise(it.exerciseId)?.met ?? 3, weightKg, it.sets * workSec(it)), 0), [w.items, weightKg])
  const name = w.name.trim() || `My routine`

  return (
    <div>
      <button type="button" onClick={() => onDone()}>← Back</button>
      <h2>{initial.items.length ? 'Edit routine' : 'Make your own routine'}</h2>
      <label style={{ display: 'grid', gap: 4, maxWidth: 420 }}>Name
        <input value={w.name} placeholder="e.g. Morning 15 minutes" onChange={(e) => setW({ ...w, name: e.target.value })} />
      </label>
      <p style={{ margin: '14px 0 6px', fontWeight: 700 }}>Which days? <span style={{ ...muted, fontWeight: 400 }}>(optional)</span></p>
      <div className="day-chips big">
        {WEEKDAYS.map((d) => (
          <button key={d} type="button" aria-pressed={!!w.days?.includes(d)}
            onClick={() => setW({ ...w, days: w.days?.includes(d) ? w.days.filter((x) => x !== d) : [...(w.days ?? []), d] })}>{d}</button>
        ))}
      </div>

      <div className="section-title"><h3>Exercises {w.items.length > 0 && <span style={muted}>· ≈ {estimateMinutes(w.items)} min · ≈ {Math.round(kcalTotal)} kcal</span>}</h3></div>
      {!w.items.length && <p style={muted}>Tap pictures below to add exercises.</p>}
      <ol className="build-list">
        {w.items.map((it, i) => {
          const e = findExercise(it.exerciseId)
          const timed = it.holdSec !== undefined
          return (
            <li key={i} className="card">
              <ExerciseGif url={e?.gifUrl} name={e?.name ?? ''} icon={e?.kind === 'yoga' ? 'yoga' : 'dumbbell'} />
              <div className="build-body">
                <b>{i + 1}. {e?.name ?? it.exerciseId}</b>
                <div className="steppers">
                  <Stepper label="sets" value={it.sets} min={1} onChange={(v) => setItem(i, { sets: v })} />
                  {timed
                    ? <Stepper label="seconds" value={it.holdSec!} min={5} step={5} onChange={(v) => setItem(i, { holdSec: v })} />
                    : <Stepper label="reps" value={it.reps ?? 10} min={1} onChange={(v) => setItem(i, { reps: v })} />}
                  <Stepper label="rest s" value={it.restSec} min={0} step={15} onChange={(v) => setItem(i, { restSec: v })} />
                  <button type="button" className="btn-link" onClick={() => setItem(i, timed ? { reps: 10, holdSec: undefined } : { holdSec: 30, reps: undefined })}>
                    {timed ? 'Count reps instead' : 'Time it instead'}
                  </button>
                </div>
              </div>
              <div className="build-move">
                <button type="button" aria-label="Move up" onClick={() => move(i, -1)} disabled={!i}>↑</button>
                <button type="button" aria-label="Move down" onClick={() => move(i, 1)} disabled={i === w.items.length - 1}>↓</button>
                <button type="button" aria-label="Remove" onClick={() => setW({ ...w, items: w.items.filter((_, j) => j !== i) })}><Icon name="trash" size={16} /></button>
              </div>
            </li>
          )
        })}
      </ol>

      <div className="big-actions" style={{ position: 'sticky', bottom: 8, zIndex: 2, background: 'var(--bg, #f4f6f1)', padding: '8px 0' }}>
        <button type="button" className="btn-primary" disabled={!w.items.length}
          onClick={() => { upsert('workouts', { ...w, name }); onDone(`Saved "${name}".${w.days?.length ? ` It's on ${w.days.join(', ')}.` : ''}`) }}>
          <Icon name="check" size={18} />Save routine{w.items.length ? ` (${w.items.length})` : ''}
        </button>
        <button type="button" className="btn-soft" onClick={() => setAdding(!adding)}>{adding ? 'Hide pictures' : '+ Add exercises'}</button>
      </div>
      {adding && (
        <section className="card" style={{ marginTop: 8 }}>
          <h3 style={{ marginTop: 0 }}>Tap to add <span style={muted}>(tap again to add it twice)</span></h3>
          <ExercisePicker picked={ids} onPick={(e) => setW({ ...w, items: [...w.items, itemFor(e)] })} />
        </section>
      )}
    </div>
  )
}
