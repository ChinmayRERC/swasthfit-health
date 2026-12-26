// Today dashboard (synopsis 5.2): what to do next, calories, water, steps, sleep and weight, and today's meals.
// Look: "Botanical Tactile" from the SwasthFit Stitch design (sand surfaces, deep green, apricot, photo hero).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { KG_PER_LB, showWeight } from '../lib/profile'
import { getLog, today, updateLog, useStore } from '../lib/store'
import { latestWeight } from '../lib/progress'
import { estimateMinutes, todayWeekday } from '../lib/workout'
import { findExercise, PROGRAMS } from '../lib/library'
import type { Meal, MealType, Session, Workout } from '../types'
import Icon from '../components/Icon'

const PHOTOS = {
  studio: { src: '/today/studio-1200.webp', srcSet: '/today/studio-640.webp 640w, /today/studio-1200.webp 1200w', w: 1200, h: 670, alt: 'A sunlit yoga room with plants and a rolled-up mat' },
  bowl: { src: '/today/bowl-900.webp', srcSet: '/today/bowl-480.webp 480w, /today/bowl-900.webp 900w', w: 900, h: 672, alt: 'A bowl of quinoa, sweet potato, chickpeas and greens' },
}

interface Next {
  label: string
  title: string
  text: string
  photo: keyof typeof PHOTOS
  figure?: string // id of an exercise whose animation plays on the photo
  primary: { to: string; text: string; icon: string }
  secondary: { to: string; text: string; icon: string }
}

const localGif = (id: string | undefined) => {
  const g = id ? findExercise(id)?.gifUrl : undefined
  return g?.startsWith('/') ? g : undefined
}

/** The one thing to do next: today's planned routine, lunch at midday, or a practice that suits the time of day. */
function nextUp(planned: Workout[], doneToday: boolean, lunchLogged: boolean, hour: number): Next {
  const plan = planned.find((w) => w.items.length)
  if (plan && !doneToday) {
    const n = plan.items.length
    return {
      label: "Today's plan", title: plan.name, photo: 'studio',
      text: `${n} exercise${n === 1 ? '' : 's'}, about ${estimateMinutes(plan.items)} min. Vision Coach can count your reps and check your form.`,
      figure: plan.items.map((it) => it.exerciseId).find((id) => localGif(id)),
      primary: { to: `/routines?start=workout:${plan.id}`, text: 'Start', icon: 'play' },
      secondary: { to: `/routines?start=workout:${plan.id}&camera=1`, text: 'Coach me', icon: 'scan' },
    }
  }
  if (hour >= 11 && hour < 16 && !lunchLogged) {
    return {
      label: 'Lunch time', title: "What's on your plate?", photo: 'bowl',
      text: 'Take a photo and SwasthFit estimates the calories and protein. You can change anything before saving.',
      primary: { to: '/food', text: 'Snap my plate', icon: 'camera' },
      secondary: { to: '/food', text: 'Type it in', icon: 'edit' },
    }
  }
  if (hour < 11) {
    const prog = PROGRAMS.find((p) => p.id === 'morning-yoga')!
    return {
      label: 'Good way to start', title: 'Morning yoga flow', photo: 'studio', figure: 'surya-namaskar',
      text: `Sun Salutations, standing poses and slow breathing, about ${estimateMinutes(prog.days[0].items)} min.`,
      primary: { to: '/yoga?start=program:morning-yoga:0', text: 'Start', icon: 'play' },
      secondary: { to: '/yoga?start=program:morning-yoga:0&camera=1', text: 'Coach me', icon: 'scan' },
    }
  }
  if (hour < 17) {
    const prog = PROGRAMS.find((p) => p.id === 'desk-break')!
    return {
      label: 'After sitting', title: 'Desk stretch break', photo: 'studio', figure: 'cross-body-shoulder-stretch',
      text: `Neck, shoulders, chest and back in about ${estimateMinutes(prog.days[0].items)} min. Good every hour or two of sitting.`,
      primary: { to: '/routines?start=program:desk-break:0', text: 'Start', icon: 'play' },
      secondary: { to: '/routines?start=program:desk-break:0&camera=1', text: 'Coach me', icon: 'scan' },
    }
  }
  return {
    label: 'Wind down', title: 'Moon Salutation', photo: 'studio', figure: 'chandra-namaskar',
    text: 'A slow, cooling sequence for the evening. Best before dinner or an hour after it.',
    primary: { to: '/yoga?start=exercise:chandra-namaskar', text: 'Start', icon: 'play' },
    secondary: { to: '/yoga?exercise=chandra-namaskar', text: 'How to do it', icon: 'info' },
  }
}

/** Three beginner poses that change every day, to try in a spare minute. */
const DAILY_POSES = ['tadasana', 'vrikshasana', 'bhujangasana', 'setu-bandhasana', 'marjaryasana', 'adho-mukha-svanasana',
  'trikonasana', 'vajrasana', 'utkatasana', 'virabhadrasana-2', 'paschimottanasana', 'balasana']
function posesForToday() {
  const day = Math.floor(new Date(today() + 'T00:00:00Z').getTime() / 864e5)
  return [0, 1, 2].map((i) => findExercise(DAILY_POSES[(day * 3 + i) % DAILY_POSES.length])).filter((e) => e && localGif(e.id))
}

/** Days in a row with at least one workout, counting back from today (or yesterday, if today has none yet). */
function streak(sessions: Session[]): number {
  const days = new Set(sessions.map((s) => s.date))
  let n = 0
  const d = new Date()
  if (!days.has(today(d))) d.setDate(d.getDate() - 1)
  while (days.has(today(d))) { n++; d.setDate(d.getDate() - 1) }
  return n
}

/** Small progress ring with an icon in the middle. */
function Ring({ pct, color, icon, size = 46, label }: { pct: number; color: string; icon: string; size?: number; label: string }) {
  const r = size / 2 - 4, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, pct / 100))
  return (
    <span className="t-ring" style={{ width: size, height: size, color }} role="img" aria-label={label}>
      <svg className="t-ring-track" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--t-track)" strokeWidth={4} />
        {f > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round"
          strokeDasharray={`${c * f} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      </svg>
      <Icon name={icon} size={size * 0.38} />
    </span>
  )
}

/** A button that opens a one-field form (sleep, weight, steps). */
function QuickEdit({ label, unit, step, onSave }: { label: string; unit: string; step: number; onSave: (n: number) => void }) {
  const [open, setOpen] = useState(false)
  const [v, setV] = useState('')
  if (!open) return <button type="button" onClick={() => setOpen(true)}>{label}</button>
  return (
    <form onSubmit={(e) => { e.preventDefault(); const n = Number(v.replace(',', '.')); if (v && n >= 0) onSave(n); setV(''); setOpen(false) }}>
      <input type="number" min={0} step={step} inputMode="decimal" autoFocus aria-label={`${label} (${unit})`} placeholder={unit} value={v} onChange={(e) => setV(e.target.value)} />
      <button disabled={!v}>Save</button>
    </form>
  )
}

const SLOTS: { type: MealType; label: string; icon: string }[] = [
  { type: 'breakfast', label: 'Breakfast', icon: 'spark' },
  { type: 'lunch', label: 'Lunch', icon: 'food' },
  { type: 'snack', label: 'Snack', icon: 'heart' },
  { type: 'dinner', label: 'Dinner', icon: 'moon' },
]

export default function Dashboard() {
  const profile = useStore('profile')!
  const meals = useStore('meals')
  const sessions = useStore('sessions')
  const logs = useStore('logs')
  const workouts = useStore('workouts')

  const d = today()
  const log = getLog(d)
  const t = profile.targets
  const todaysMeals = meals.filter((m) => m.date === d).sort((a, b) => a.time.localeCompare(b.time))
  const sum = (k: keyof Pick<Meal, 'calories' | 'proteinG' | 'carbsG' | 'fatG'>) => todaysMeals.reduce((a, m) => a + m[k], 0)
  const eaten = sum('calories'), protein = sum('proteinG'), carbs = sum('carbsG'), fat = sum('fatG')
  const todaysSessions = sessions.filter((s) => s.date === d)
  const burned = Math.round(todaysSessions.reduce((a, s) => a + s.caloriesBurned, 0))
  const movedMin = Math.round(todaysSessions.reduce((a, s) => a + s.durationSec, 0) / 60)
  const planned = workouts.filter((w) => w.days?.includes(todayWeekday()))
  const imp = profile.units === 'imperial'
  const kg = latestWeight(logs, profile)
  const hour = new Date().getHours()
  const next = nextUp(planned, todaysSessions.length > 0, todaysMeals.some((m) => m.type === 'lunch'), hour)
  const photo = PHOTOS[next.photo]
  const figure = localGif(next.figure)
  const days = streak(sessions)
  const poses = posesForToday()

  // Simple rule-based nudges from today's numbers.
  const tips = [
    log.waterMl < t.waterMl / 2 && hour >= 14 && 'You are below half your water goal. Have a glass of water now.',
    log.steps < t.steps / 2 && hour >= 17 && 'A 15-minute walk adds about 1,500–2,000 steps.',
    log.sleepHours > 0 && log.sleepHours < 7 && 'Under 7 hours of sleep. Aim for 7–9 hours tonight (AASM).',
    eaten > t.calories * 1.1 && 'You are above your calorie target today. Choose a light, high-protein dinner.',
    todaysMeals.length > 0 && protein < 40 && hour >= 15 && `Only ${protein} g protein so far today. Add dal, paneer, eggs or curd to your next meal.`,
  ].filter(Boolean) as string[]

  const left = Math.max(0, t.calories - eaten)
  const frac = Math.min(1, eaten / t.calories)
  const macroKcal = protein * 4 + carbs * 4 + fat * 9
  const weekAgo = logs.filter((l) => l.weightKg && l.date <= today(new Date(Date.now() - 6 * 864e5))).sort((a, b) => b.date.localeCompare(a.date))[0]?.weightKg
  const change = kg && weekAgo ? Math.round((kg - weekAgo) * 10) / 10 : 0
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const fmt = (n: number) => n.toLocaleString('en-IN')
  const R = 52, C = 2 * Math.PI * R

  return (
    <div className="page-container today">
      <header className="t-head">
        <div>
          <p className="t-date">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>{hello}, {profile.name}</h1>
        </div>
        <div className="t-head-actions">
          <Link className="t-btn t-btn-apricot" to="/food"><Icon name="plus" size={18} />Log food</Link>
          <Link className="t-btn t-btn-line" to="/vision-coach"><Icon name="scan" size={18} />Vision Coach</Link>
        </div>
      </header>

      {profile.incomplete && (
        <div className="profile-banner" role="note">
          <p><b>Your targets are general.</b> Add your age, height, weight and goal to get targets made for you.</p>
          <Link className="btn-primary" to="/onboarding">Add my details</Link>
        </div>
      )}

      <div className="t-grid">
        <section className={`t-card t-next t-next-${next.photo}`} aria-labelledby="t-next-title">
          <div className="t-next-photo">
            <img src={photo.src} srcSet={photo.srcSet} sizes="(max-width: 900px) 100vw, 640px" alt={photo.alt} width={photo.w} height={photo.h} fetchPriority="high" />
            {figure && (
              <span className="t-medal" title="Your coach shows the pose">
                <img src={figure} alt="" width={320} height={320} />
              </span>
            )}
            {movedMin > 0 && <span className="t-done"><Icon name="check" size={14} />{movedMin} min done today</span>}
          </div>
          <div className="t-next-body">
            <p className="t-label">{next.label}</p>
            <h2 id="t-next-title">{next.title}</h2>
            <p className="t-next-text">{next.text}</p>
            <div className="t-actions">
              <Link className="t-btn t-btn-light" to={next.primary.to}><Icon name={next.primary.icon} size={18} />{next.primary.text}</Link>
              <Link className="t-btn t-btn-glass" to={next.secondary.to}><Icon name={next.secondary.icon} size={18} />{next.secondary.text}</Link>
            </div>
          </div>
        </section>

        <section className="t-card t-fuel" aria-label="Calories today">
          <div className="t-fuel-top">
            <div className="t-fuel-ring">
              <svg width={128} height={128} viewBox="0 0 120 120" role="img" aria-label={`${Math.round(frac * 100)}% of the calorie goal eaten`}>
                <circle cx={60} cy={60} r={R} fill="none" stroke="var(--t-track)" strokeWidth={9} />
                {frac > 0 && <circle className="t-arc" cx={60} cy={60} r={R} fill="none" stroke="var(--t-apricot-2)" strokeWidth={9} strokeLinecap="round" transform="rotate(-90 60 60)"
                  style={{ strokeDasharray: C, strokeDashoffset: C * (1 - frac), '--c': C } as React.CSSProperties} />}
              </svg>
              <div><b>{fmt(left)}</b><span>kcal left</span></div>
            </div>
            <dl>
              {([['Eaten', eaten], ['Burned', burned], ['Goal', t.calories]] as const).map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{fmt(v)}</dd></div>
              ))}
            </dl>
          </div>
          <div className="t-macro-wrap">
          <div className="t-macros" role="img" aria-label={`Protein ${protein} g, carbs ${carbs} g, fat ${fat} g`}>
            {macroKcal
              ? [[protein * 4, 'var(--t-green-2)'], [carbs * 4, 'var(--t-apricot-2)'], [fat * 9, 'var(--t-clay)']].map(([k, col], i) => <span key={i} style={{ flex: k as number, background: col as string }} />)
              : <span style={{ flex: 1, background: 'var(--t-track)' }} />}
          </div>
          <div className="t-macro-key">
            <span><i style={{ background: 'var(--t-green-2)' }} />Protein <b>{protein} g</b></span>
            <span><i style={{ background: 'var(--t-apricot-2)' }} />Carbs <b>{carbs} g</b></span>
            <span><i style={{ background: 'var(--t-clay)' }} />Fat <b>{fat} g</b></span>
          </div>
          </div>
          <p className="t-streak">
            <Icon name="bolt" size={16} />
            {days >= 2 ? <><b>{days} days</b> in a row with a workout</> : days === 1 ? <>Worked out {todaysSessions.length ? 'today' : 'yesterday'}. Keep it going.</> : <>Do any workout today to start a streak.</>}
          </p>
        </section>

        <div className="t-wells">
          <section className="t-well">
            <div className="t-well-top">
              <Ring pct={(log.waterMl / t.waterMl) * 100} color="var(--t-water)" icon="drop" label={`${Math.round((log.waterMl / t.waterMl) * 100)}% of water goal`} />
              <div><h2>Water</h2><p><b>{(log.waterMl / 1000).toFixed(2).replace(/0$/, '')}</b><span>of {t.waterMl / 1000} L</span></p></div>
            </div>
            <div className="t-well-actions">
              <button type="button" className="t-grow" onClick={() => updateLog({ waterMl: getLog().waterMl + 250 })}>+ 250 ml</button>
              <button type="button" aria-label="Remove 250 ml" onClick={() => updateLog({ waterMl: Math.max(0, getLog().waterMl - 250) })}>−</button>
            </div>
          </section>
          <section className="t-well">
            <div className="t-well-top">
              <Ring pct={(log.steps / t.steps) * 100} color="var(--t-green-2)" icon="feet" label={`${Math.round((log.steps / t.steps) * 100)}% of step goal`} />
              <div><h2>Steps</h2><p><b>{fmt(log.steps)}</b><span>of {fmt(t.steps)}</span></p></div>
            </div>
            <div className="t-well-actions">
              <button type="button" className="t-grow" onClick={() => updateLog({ steps: getLog().steps + 1000 })}>+ 1,000</button>
              <QuickEdit label="Edit" unit="steps" step={1} onSave={(n) => updateLog({ steps: Math.round(n) })} />
            </div>
          </section>
          <section className="t-well">
            <div className="t-well-top">
              <Ring pct={(log.sleepHours / t.sleepHours) * 100} color="var(--t-sleep)" icon="moon" label={`${Math.round((log.sleepHours / t.sleepHours) * 100)}% of sleep goal`} />
              <div><h2>Sleep</h2><p><b>{log.sleepHours}</b><span>of {t.sleepHours} h</span></p></div>
            </div>
            <div className="t-well-actions">
              <QuickEdit label={log.sleepHours ? 'Edit' : 'Log sleep'} unit="hours" step={0.5} onSave={(n) => n <= 24 && updateLog({ sleepHours: n })} />
            </div>
          </section>
          <section className="t-well">
            <div className="t-well-top">
              <Ring pct={log.weightKg ? 100 : 0} color="var(--t-apricot)" icon="scale" label={log.weightKg ? 'Weight logged today' : 'Weight not logged today'} />
              <div>
                <h2>Weight</h2>
                <p><b>{showWeight(kg, profile.units).split(' ')[0]}</b><span>{imp ? 'lb' : 'kg'}</span></p>
              </div>
            </div>
            <p className="t-well-note">{change ? `${change > 0 ? '+' : '−'}${Math.abs(imp ? Math.round(change / KG_PER_LB * 10) / 10 : change)} ${imp ? 'lb' : 'kg'} since last week` : log.weightKg ? 'Logged today' : 'Not logged today'}</p>
            <div className="t-well-actions">
              <QuickEdit label="Log weight" unit={imp ? 'lb' : 'kg'} step={0.1} onSave={(n) => { const w = n * (imp ? KG_PER_LB : 1); if (w >= 25 && w <= 300) updateLog({ weightKg: Math.round(w * 10) / 10 }) }} />
            </div>
          </section>
        </div>

        <section className="t-card t-meals" aria-labelledby="t-meals-title">
          {next.photo !== 'bowl' && (
            <div className="t-meals-photo">
              <img src={PHOTOS.bowl.src} srcSet={PHOTOS.bowl.srcSet} sizes="(max-width: 900px) 100vw, 640px" alt="" width={PHOTOS.bowl.w} height={PHOTOS.bowl.h} loading="lazy" />
            </div>
          )}
          <div className="t-card-head">
            <h2 id="t-meals-title">Today's meals</h2>
            <span className="t-total">{fmt(eaten)} kcal</span>
            <Link to="/meals">See all</Link>
          </div>
          <ol className="t-timeline">
            {SLOTS.map((s) => {
              const list = todaysMeals.filter((m) => m.type === s.type)
              return (
                <li key={s.type} className={list.length ? 'is-logged' : ''}>
                  <span className="t-dot"><Icon name={s.icon} size={15} /></span>
                  <div className="t-slot">
                    <p className="t-slot-name">{s.label}</p>
                    {list.length ? list.map((m) => (
                      <div key={m.id} className="t-meal">
                        <div>
                          <p>{m.name}</p>
                          <small>{m.time}{m.servingSize ? `, ${m.servingSize}` : ''}, {m.proteinG} g protein</small>
                        </div>
                        {m.source === 'photo' && <span className="t-chip">From photo</span>}
                        <b>{m.calories} <small>kcal</small></b>
                      </div>
                    )) : <Link className="t-slot-empty" to="/food">Log {s.label.toLowerCase()}</Link>}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        <div className="t-side">
          <section className="t-card t-coach" aria-label="Coach tip">
            <span className="t-coach-icon"><Icon name="bulb" size={20} /></span>
            <div>
              <p className="t-label">Coach tip</p>
              <p className="t-coach-text">{tips[0] ?? (planned.length ? `Today's plan: ${planned.map((w) => w.name).join(', ')}.` : 'Ask the coach anything about food, workouts or yoga. It can also log things for you.')}</p>
              <Link to="/coach">Ask the coach</Link>
            </div>
          </section>

          {poses.length > 0 && (
            <section className="t-card t-poses" aria-labelledby="t-poses-title">
              <div className="t-poses-head">
                <h2 id="t-poses-title">Poses for a spare minute</h2>
                <Link to="/yoga">All yoga</Link>
              </div>
              <ul>
                {poses.map((e) => {
                  const [name, sanskrit] = e!.name.replace(/\)$/, '').split(' (')
                  return (
                    <li key={e!.id}>
                      <Link to={`/yoga?exercise=${e!.id}`}>
                        <img src={localGif(e!.id)} alt="" width={320} height={320} loading="lazy" />
                        <b>{name}</b>
                        {sanskrit && <small>{sanskrit}</small>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
