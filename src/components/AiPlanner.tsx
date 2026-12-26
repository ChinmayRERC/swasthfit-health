// AI week planner: tap a few answers (goal, days, time, kit), NVIDIA's model picks a week of workouts from our library,
// then preview it, start any day, and add it all to the week.
import { useState } from 'react'
import type { Goal, Level, Weekday, WorkoutItem } from '../types'
import { AI_TAG, catalogue, PLAN_DAYS, toPlan, type Focus, type Kit, type Plan, type PlanAsk } from '../lib/aiPlan'
import { planWeek } from '../lib/ai'
import { findExercise } from '../lib/library'
import { newId, remove, upsert, useStore } from '../lib/store'
import { useSession } from '../lib/supabase'
import { estimateMinutes, todayWeekday } from '../lib/workout'
import Icon from './Icon'
import SignIn from './SignIn'
import { Thumbs } from './RoutineBits'
import { muted } from './ui'

type IconName = Parameters<typeof Icon>[0]['name']
const GOALS: { id: Goal; label: string; icon: IconName }[] = [
  { id: 'lose', label: 'Lose weight', icon: 'bolt' },
  { id: 'gain', label: 'Build muscle', icon: 'dumbbell' },
  { id: 'strength', label: 'Get stronger', icon: 'target' },
  { id: 'maintain', label: 'Stay fit', icon: 'heart' },
]
const LEVELS: { id: Level; label: string }[] = [{ id: 'beginner', label: 'New to it' }, { id: 'intermediate', label: 'Some experience' }, { id: 'advanced', label: 'Very fit' }]
const MINUTES = [15, 20, 30, 45]
const KITS: { id: Kit; label: string }[] = [{ id: 'dumbbells', label: 'Dumbbells' }, { id: 'band', label: 'Resistance band' }]
const FOCUS: { id: Focus; label: string }[] = [
  { id: 'strength', label: 'Strength' }, { id: 'cardio', label: 'Cardio' }, { id: 'yoga', label: 'Yoga' },
  { id: 'flexibility', label: 'Flexibility' }, { id: 'back', label: 'Back care' },
]

/** The last answers, so reopening the planner (or making another plan) starts from them. */
let lastAsk: PlanAsk | null = null

interface Props { onBack: () => void; onStart: (title: string, items: WorkoutItem[], workoutId?: string, camera?: boolean) => void; onSaved: (msg: string) => void }

export default function AiPlanner({ onBack, onStart, onSaved }: Props) {
  const profile = useStore('profile')
  const workouts = useStore('workouts')
  const session = useSession()
  const [ask, setAsk] = useState<PlanAsk>(() => lastAsk ?? ({
    goal: profile?.goal ?? 'maintain', level: profile?.level ?? 'beginner', days: profile?.level === 'beginner' ? 3 : 4,
    minutes: 20, kit: [], focus: [], notes: '', age: profile?.age,
  }))
  const [phase, setPhase] = useState<'ask' | 'thinking' | 'plan'>('ask')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [error, setError] = useState('')
  const [replace, setReplace] = useState(true)
  const set = (patch: Partial<PlanAsk>) => setAsk((a) => ({ ...a, ...patch }))
  const flip = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  const oldAi = workouts.filter((w) => w.name.endsWith(AI_TAG))

  async function make() {
    setError('')
    lastAsk = ask
    setPhase('thinking')
    try {
      const lines = catalogue(ask)
      const p = toPlan(await planWeek(ask, lines), new Set(lines.map((l) => l.split('|')[0])))
      if (!p) throw new Error('The AI did not return a usable plan. Please try again.')
      setPlan(p)
      setPhase('plan')
    } catch (e) {
      setError((e as Error).message)
      setPhase('ask')
    }
  }

  function save() {
    if (!plan) return
    if (replace) oldAi.forEach((w) => remove('workouts', w.id))
    plan.days.forEach((d) => upsert('workouts', { id: newId(), name: `${d.name}${AI_TAG}`, items: d.items, days: [d.day] }))
    onSaved(`Added "${plan.title}" to your week: ${plan.days.map((d) => d.day).join(', ')}.`)
  }

  if (phase === 'thinking') return (
    <div className="ai-plan">
      <div className="ai-thinking" role="status">
        <div className="ai-think-week" aria-hidden="true">{PLAN_DAYS.map((d, i) => <span key={d} style={{ animationDelay: `${i * 90}ms` }}>{d[0]}</span>)}</div>
        <b>Planning your week…</b>
        <span style={muted}>Picking from {catalogue(ask).length} exercises and poses that suit you. This takes up to a minute.</span>
      </div>
    </div>
  )

  if (phase === 'plan' && plan) return (
    <div className="ai-plan">
      <button type="button" onClick={() => setPhase('ask')}>← Change answers</button>
      <header className="ai-plan-head">
        <span className="ai-badge"><Icon name="spark" size={14} />AI plan</span>
        <h2>{plan.title}</h2>
        {plan.summary && <p style={muted}>{plan.summary}</p>}
      </header>
      <div className="ai-week" aria-label="Your week">
        {PLAN_DAYS.map((d) => {
          const w = plan.days.find((x) => x.day === d)
          return <span key={d} className={w ? 'on' : ''} title={w ? w.name : plan.rest[d] ?? 'Rest'}><b>{d}</b><small>{w ? `${estimateMinutes(w.items)}′` : 'rest'}</small></span>
        })}
      </div>
      <div className="ai-days">
        {plan.days.map((d) => <PlanDayCard key={d.day} day={d.day} name={d.name} items={d.items} today={d.day === todayWeekday()} onStart={onStart} />)}
      </div>
      {Object.keys(plan.rest).length > 0 && (
        <p style={{ ...muted, margin: '10px 0' }}>Rest days: {PLAN_DAYS.filter((d) => plan.rest[d]).map((d) => `${d} (${plan.rest[d]})`).join(' · ')}</p>
      )}
      {plan.tips.length > 0 && <ul className="ai-tips">{plan.tips.map((t) => <li key={t}><Icon name="bulb" size={16} />{t}</li>)}</ul>}
      <p className="ai-note"><Icon name="info" size={14} />General fitness guidance made by AI, not medical advice. Check the moves, and stop if anything hurts.</p>
      <div className="big-actions ai-save">
        <button type="button" className="btn-primary" onClick={save}><Icon name="cal" size={18} />Add to my week</button>
        <button type="button" className="btn-soft" onClick={make}><Icon name="spark" size={18} />Make another</button>
      </div>
      {oldAi.length > 0 && (
        <label className="ai-replace"><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />Replace my earlier AI plan ({oldAi.length} {oldAi.length === 1 ? 'routine' : 'routines'})</label>
      )}
    </div>
  )

  return (
    <div className="ai-plan">
      <button type="button" onClick={onBack}>← Back</button>
      <header className="ai-plan-head">
        <span className="ai-badge"><Icon name="spark" size={14} />AI planner</span>
        <h2>Plan my week</h2>
        <p style={muted}>Tap your answers. The AI builds a week from the app's exercises and yoga poses, and you can change anything after.</p>
      </header>
      {!session && <section className="card" style={{ marginBottom: 12 }}><p style={{ marginTop: 0 }}>Sign in to use the AI planner. Your answers stay the same.</p><SignIn /></section>}

      <fieldset className="ai-q">
        <legend>What's your goal?</legend>
        <div className="ai-goals">
          {GOALS.map((g) => (
            <button key={g.id} type="button" aria-pressed={ask.goal === g.id} onClick={() => set({ goal: g.id })}><Icon name={g.icon} size={22} />{g.label}</button>
          ))}
        </div>
      </fieldset>

      <fieldset className="ai-q">
        <legend>How fit are you now?</legend>
        <div className="ai-seg">{LEVELS.map((l) => <button key={l.id} type="button" aria-pressed={ask.level === l.id} onClick={() => set({ level: l.id })}>{l.label}</button>)}</div>
      </fieldset>

      <div className="ai-row">
        <fieldset className="ai-q">
          <legend>Days a week</legend>
          <div className="ai-seg">{[2, 3, 4, 5, 6].map((n) => <button key={n} type="button" aria-pressed={ask.days === n} onClick={() => set({ days: n })}>{n}</button>)}</div>
        </fieldset>
        <fieldset className="ai-q">
          <legend>Minutes each time</legend>
          <div className="ai-seg">{MINUTES.map((n) => <button key={n} type="button" aria-pressed={ask.minutes === n} onClick={() => set({ minutes: n })}>{n}</button>)}</div>
        </fieldset>
      </div>

      <fieldset className="ai-q">
        <legend>What do you have? <span style={{ ...muted, fontWeight: 400 }}>A mat, a wall and a chair are assumed.</span></legend>
        <div className="ai-chips">{KITS.map((k) => <button key={k.id} type="button" aria-pressed={ask.kit.includes(k.id)} onClick={() => set({ kit: flip(ask.kit, k.id) })}>{ask.kit.includes(k.id) && <Icon name="check" size={14} />}{k.label}</button>)}</div>
      </fieldset>

      <fieldset className="ai-q">
        <legend>Anything to focus on? <span style={{ ...muted, fontWeight: 400 }}>Optional</span></legend>
        <div className="ai-chips">{FOCUS.map((f) => <button key={f.id} type="button" aria-pressed={ask.focus.includes(f.id)} onClick={() => set({ focus: flip(ask.focus, f.id) })}>{ask.focus.includes(f.id) && <Icon name="check" size={14} />}{f.label}</button>)}</div>
      </fieldset>

      <label className="ai-q ai-notes"><span>Anything the AI should know? <span style={{ ...muted, fontWeight: 400 }}>Optional</span></span>
        <input value={ask.notes} maxLength={300} placeholder="e.g. knee pain, mornings only, no jumping" onChange={(e) => set({ notes: e.target.value })} />
        <small style={{ ...muted, fontWeight: 400 }}>Sent to the AI with your answers. Leave out names and medical records.</small>
      </label>

      {error && <p className="tip" role="alert">{error}</p>}
      <div className="big-actions">
        <button type="button" className="btn-primary" onClick={make} disabled={!session}><Icon name="spark" size={18} />Make my plan</button>
      </div>
    </div>
  )
}

function PlanDayCard({ day, name, items, today, onStart }: { day: Weekday; name: string; items: WorkoutItem[]; today: boolean; onStart: Props['onStart'] }) {
  const [open, setOpen] = useState(false)
  return (
    <article className={`card ai-day${today ? ' is-today' : ''}`}>
      <button type="button" className="ai-day-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="ai-day-name">{today ? 'Today' : day}</span>
        <span style={{ flex: 1, minWidth: 0 }}><b>{name}</b><span style={{ ...muted, display: 'block' }}>{items.length} exercises · ≈ {estimateMinutes(items)} min</span></span>
        <Icon name="down" size={18} />
      </button>
      <Thumbs items={items} size={56} />
      {open && (
        <ol className="ai-items">
          {items.map((it, i) => <li key={i}><span>{findExercise(it.exerciseId)?.name ?? it.exerciseId}</span><span style={muted}>{it.sets} × {it.reps ? it.reps : `${it.holdSec} s`}</span></li>)}
        </ol>
      )}
      <div className="ai-day-actions">
        <button type="button" className="btn-primary" onClick={() => onStart(name, items)}><Icon name="play" size={16} />Start</button>
        <button type="button" className="btn-soft" onClick={() => onStart(name, items, undefined, true)}><Icon name="camera" size={16} />With camera</button>
      </div>
    </article>
  )
}
