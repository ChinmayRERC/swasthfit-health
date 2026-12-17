// Today dashboard (synopsis 5.2): calories, steps, water, sleep and weight with goal rings and one-tap logging.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { KG_PER_LB, showWeight } from '../lib/profile'
import { getLog, today, updateLog, useStore } from '../lib/store'
import { latestWeight } from '../lib/progress'
import { todayWeekday } from '../lib/workout'

function Ring({ value, goal, color, label, display }: { value: number; goal: number; color: string; label: string; display: string }) {
  const r = 34, c = 2 * Math.PI * r, frac = Math.min(1, goal ? value / goal : 0)
  return (
    <article className="stat-card" style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
      <svg width={84} height={84} viewBox="0 0 84 84" role="img" aria-label={`${label}: ${display} of ${goal}`}>
        <circle cx={42} cy={42} r={r} fill="none" stroke="#e8eee9" strokeWidth={9} />
        {frac > 0 && (
          <circle cx={42} cy={42} r={r} fill="none" stroke={color} strokeWidth={9} strokeLinecap="round"
            strokeDasharray={`${c * frac} ${c}`} transform="rotate(-90 42 42)" />
        )}
        <text x={42} y={47} textAnchor="middle" fontSize={15} fontWeight={700} fill="#214d32">{Math.round(frac * 100)}%</text>
      </svg>
      <div>
        <span>{label}</span>
        <h2 style={{ margin: '6px 0 4px' }}>{display}</h2>
        <p style={{ margin: 0 }}>Goal {goal.toLocaleString('en-IN')}</p>
      </div>
    </article>
  )
}

export default function Dashboard() {
  const profile = useStore('profile')!
  const meals = useStore('meals')
  const sessions = useStore('sessions')
  const logs = useStore('logs')
  const workouts = useStore('workouts')
  const [steps, setSteps] = useState('')
  const [sleep, setSleep] = useState('')
  const [weight, setWeight] = useState('')

  const d = today()
  const log = getLog(d)
  const todaysMeals = meals.filter((m) => m.date === d)
  const eaten = todaysMeals.reduce((t, m) => t + m.calories, 0)
  const protein = todaysMeals.reduce((t, m) => t + m.proteinG, 0)
  const burned = Math.round(sessions.filter((s) => s.date === d).reduce((t, s) => t + s.caloriesBurned, 0))
  const t = profile.targets
  const planned = workouts.filter((w) => w.days?.includes(todayWeekday()))
  const imp = profile.units === 'imperial'
  const kg = latestWeight(logs, profile)

  // Simple rule-based nudges from today's numbers.
  const hour = new Date().getHours()
  const tips = [
    log.waterMl < t.waterMl / 2 && hour >= 14 && 'You are below half your water goal. Have a glass of water now.',
    log.steps < t.steps / 2 && hour >= 17 && 'A 15-minute walk adds about 1,500–2,000 steps.',
    planned.length > 0 && !sessions.some((s) => s.date === d) && `Today's plan: ${planned.map((w) => w.name).join(', ')}.`,
    log.sleepHours > 0 && log.sleepHours < 7 && 'Under 7 hours of sleep. Aim for 7–9 hours tonight (AASM).',
    eaten > t.calories * 1.1 && 'You are above your calorie target today. Choose a light, high-protein dinner.',
  ].filter(Boolean) as string[]

  const num = (v: string) => Number(v.replace(',', '.'))
  const quick = { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 } as const

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <p className="eyebrow">YOUR DAILY WELLNESS</p>
          <h1>Today</h1>
          <p>Welcome back, {profile.name}!</p>
        </div>
        <div className="date-label">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</div>
      </header>

      <section className="welcome-card">
        <div>
          <p>COACH TIPS</p>
          {tips.length ? tips.slice(0, 3).map((tip) => <h2 key={tip} style={{ fontSize: 18 }}>{tip}</h2>) : <h2>Small steps, healthier life.</h2>}
          <p style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <Link to="/vision-coach">📷 Vision Coach</Link><Link to="/coach">💬 Ask the AI coach</Link><Link to="/yoga">🧘 Yoga</Link>
          </p>
        </div>
        <span className="welcome-icon" aria-hidden="true">🌿</span>
      </section>

      <section className="dashboard-grid">
        <Ring label="🔥 Calories eaten" value={eaten} goal={t.calories} color="#ea580c" display={`${eaten.toLocaleString('en-IN')} kcal`} />
        <Ring label="👟 Steps" value={log.steps} goal={t.steps} color="#16a34a" display={log.steps.toLocaleString('en-IN')} />
        <Ring label="💧 Water" value={log.waterMl} goal={t.waterMl} color="#0284c7" display={`${log.waterMl} ml`} />
        <Ring label="😴 Sleep" value={log.sleepHours} goal={t.sleepHours} color="#7c3aed" display={`${log.sleepHours} h`} />
        <article className="stat-card">
          <span>⚡ Burned in workouts</span>
          <h2>≈ {burned} kcal</h2>
          <p>Net today ≈ {(eaten - burned).toLocaleString('en-IN')} kcal · protein {protein} g</p>
        </article>
        <article className="stat-card">
          <span>⚖️ Weight</span>
          <h2>{showWeight(kg, profile.units)}</h2>
          <p>{log.weightKg ? 'Logged today' : 'Log it below'}</p>
        </article>
      </section>

      <section className="activity-card">
        <h2>Quick log</h2>
        <div style={quick}>
          <span>💧 Water:</span>
          {[250, 500].map((ml) => <button key={ml} onClick={() => updateLog({ waterMl: getLog().waterMl + ml })}>+{ml} ml</button>)}
          <button onClick={() => updateLog({ waterMl: Math.max(0, getLog().waterMl - 250) })} aria-label="Remove 250 ml">−250</button>
        </div>
        <form style={quick} onSubmit={(e) => { e.preventDefault(); if (num(steps) >= 0) updateLog({ steps: Math.round(num(steps)) }); setSteps('') }}>
          <label>👟 Steps today <input type="number" min={0} inputMode="numeric" value={steps} onChange={(e) => setSteps(e.target.value)} style={{ width: 110 }} /></label>
          <button disabled={!steps}>Save</button>
          <button type="button" onClick={() => updateLog({ steps: getLog().steps + 1000 })}>+1,000</button>
        </form>
        <form style={quick} onSubmit={(e) => { e.preventDefault(); if (num(sleep) >= 0 && num(sleep) <= 24) updateLog({ sleepHours: num(sleep) }); setSleep('') }}>
          <label>😴 Slept last night (h) <input type="number" min={0} max={24} step={0.5} value={sleep} onChange={(e) => setSleep(e.target.value)} style={{ width: 80 }} /></label>
          <button disabled={!sleep}>Save</button>
        </form>
        <form style={quick} onSubmit={(e) => {
          e.preventDefault()
          const w = num(weight) * (imp ? KG_PER_LB : 1)
          if (w >= 25 && w <= 300) updateLog({ weightKg: Math.round(w * 10) / 10 })
          setWeight('')
        }}>
          <label>⚖️ Weight ({imp ? 'lb' : 'kg'}) <input type="number" step={0.1} value={weight} onChange={(e) => setWeight(e.target.value)} style={{ width: 90 }} /></label>
          <button disabled={!weight}>Save</button>
        </form>
      </section>

      <section className="activity-card">
        <h2>Today's workout</h2>
        {planned.length ? (
          <p>{planned.map((w) => w.name).join(', ')} · <Link to="/routines">Open in Routines to start</Link></p>
        ) : (
          <p>Nothing planned for {todayWeekday()}. <Link to="/routines">Plan your week</Link> or <Link to="/workouts">pick an exercise</Link>.</p>
        )}
      </section>

      <section className="activity-card">
        <h2>Today's food</h2>
        {todaysMeals.length ? (
          <ul>{todaysMeals.map((m) => <li key={m.id}>{m.type}: {m.name}, {m.calories} kcal</li>)}</ul>
        ) : <p>No meals logged yet.</p>}
        <Link to="/food">+ Log a meal</Link>
      </section>
    </div>
  )
}
