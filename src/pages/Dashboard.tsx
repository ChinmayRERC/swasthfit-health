// Today dashboard (synopsis 5.2): calories, steps, water, sleep and weight with goal rings and one-tap logging.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { KG_PER_LB, showWeight } from '../lib/profile'
import { getLog, today, updateLog, useStore } from '../lib/store'
import { latestWeight } from '../lib/progress'
import { todayWeekday } from '../lib/workout'
import Icon from '../components/Icon'

type Tile = { icon: string; tint: string; color: string; label: string; value: string; unit: string; pct?: number; note?: string }

function StatTile({ t, children }: { t: Tile; children: React.ReactNode }) {
  return (
    <section className="stat-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span className="icon-tile" style={{ background: t.tint, color: t.color }}><Icon name={t.icon} size={18} /></span>
        <h2>{t.label}</h2>
      </div>
      <p className="stat-value">{t.value} <small>{t.unit}</small></p>
      {t.pct !== undefined
        ? <div className="bar" role="img" aria-label={`${Math.round(t.pct)}% of goal`}><span style={{ width: `${Math.min(100, t.pct)}%`, background: t.color }} /></div>
        : <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: '#1F8A4C' }}>{t.note}</p>}
      {children}
    </section>
  )
}

/** A tile button that opens a one-field form (sleep, weight, steps). */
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

export default function Dashboard() {
  const profile = useStore('profile')!
  const meals = useStore('meals')
  const sessions = useStore('sessions')
  const logs = useStore('logs')
  const workouts = useStore('workouts')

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

  const left = Math.max(0, t.calories - eaten)
  const frac = Math.min(1, eaten / t.calories)
  const carbs = todaysMeals.reduce((a, m) => a + m.carbsG, 0)
  const fat = todaysMeals.reduce((a, m) => a + m.fatG, 0)
  const macroKcal = protein * 4 + carbs * 4 + fat * 9
  const weekAgo = logs.filter((l) => l.weightKg && l.date <= today(new Date(Date.now() - 6 * 864e5))).sort((a, b) => b.date.localeCompare(a.date))[0]?.weightKg
  const change = kg && weekAgo ? Math.round((kg - weekAgo) * 10) / 10 : 0
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const fmt = (n: number) => n.toLocaleString('en-IN')
  const r = 50, c = 2 * Math.PI * r

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <p className="muted" style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</p>
          <h1>{hello}, {profile.name}</h1>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link className="btn" to="/food"><Icon name="food" size={18} />Log food</Link>
          <Link className="btn-primary" to="/vision-coach"><Icon name="scan" size={18} />Vision Coach</Link>
        </div>
      </header>

      {profile.incomplete && (
        <div className="profile-banner" role="note">
          <p><b>Your targets are general.</b> Add your age, height, weight and goal to get targets made for you.</p>
          <Link className="btn-primary" to="/onboarding">Add my details</Link>
        </div>
      )}

      <div className="today-grid">
        <section className="hero" aria-label="Calories today" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div style={{ position: 'relative', width: 120, height: 120, flex: 'none' }}>
              <svg width={120} height={120} viewBox="0 0 112 112" role="img" aria-label={`${Math.round(frac * 100)}% of the calorie goal eaten`}>
                <circle cx={56} cy={56} r={r} fill="none" stroke="#fff" strokeOpacity={0.14} strokeWidth={10} />
                {frac > 0 && <circle cx={56} cy={56} r={r} fill="none" stroke="#F2B33D" strokeWidth={10} strokeLinecap="round" strokeDasharray={`${c * frac} ${c}`} transform="rotate(-90 56 56)" />}
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', textAlign: 'center' }}>
                <b style={{ fontSize: 26, lineHeight: '30px' }}>{fmt(left)}</b>
                <span style={{ fontSize: 12, color: '#C9DDD0' }}>kcal left</span>
              </div>
            </div>
            <dl style={{ margin: 0, flex: 1, display: 'grid', gap: 12, fontSize: 15 }}>
              {([['Eaten', eaten], ['Burned', burned], ['Goal', t.calories]] as const).map(([k, v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between' }}><dt style={{ color: '#C9DDD0' }}>{k}</dt><dd style={{ margin: 0, fontWeight: 700 }}>{fmt(v)}</dd></div>
              ))}
            </dl>
          </div>
          <div role="img" aria-label={`Protein ${protein} g, carbs ${carbs} g, fat ${fat} g`} style={{ display: 'flex', gap: 3, height: 8 }}>
            {macroKcal ? [[protein * 4, '#8FD8A8'], [carbs * 4, '#F2B33D'], [fat * 9, '#F4876A']].map(([k, col], i) => <span key={i} style={{ flex: k as number, borderRadius: 4, background: col as string }} />)
              : <span style={{ flex: 1, borderRadius: 4, background: 'rgba(255,255,255,.14)' }} />}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#C9DDD0' }}>
            <span>Protein <b style={{ color: '#fff' }}>{protein} g</b></span><span>Carbs <b style={{ color: '#fff' }}>{carbs} g</b></span><span>Fat <b style={{ color: '#fff' }}>{fat} g</b></span>
          </div>
        </section>

        <div className="stat-grid">
          <StatTile t={{ icon: 'feet', tint: '#E2F3E8', color: '#22A05A', label: 'Steps', value: fmt(log.steps), unit: `/ ${fmt(t.steps)}`, pct: (log.steps / t.steps) * 100 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" style={{ flex: 1, padding: 0 }} onClick={() => updateLog({ steps: getLog().steps + 1000 })}>+ 1,000</button>
              <QuickEdit label="Edit" unit="steps" step={1} onSave={(n) => updateLog({ steps: Math.round(n) })} />
            </div>
          </StatTile>
          <StatTile t={{ icon: 'drop', tint: '#E3EEFB', color: '#2F7FD8', label: 'Water', value: (log.waterMl / 1000).toFixed(2).replace(/0$/, ''), unit: `/ ${t.waterMl / 1000} L`, pct: (log.waterMl / t.waterMl) * 100 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" style={{ flex: 1, padding: 0 }} onClick={() => updateLog({ waterMl: getLog().waterMl + 250 })}>+ 250 ml</button>
              <button type="button" aria-label="Remove 250 ml" style={{ padding: '0 12px' }} onClick={() => updateLog({ waterMl: Math.max(0, getLog().waterMl - 250) })}>−</button>
            </div>
          </StatTile>
          <StatTile t={{ icon: 'moon', tint: '#ECE9FA', color: '#6A5ACD', label: 'Sleep', value: String(log.sleepHours), unit: `/ ${t.sleepHours} h`, pct: (log.sleepHours / t.sleepHours) * 100 }}>
            <QuickEdit label="Edit" unit="hours" step={0.5} onSave={(n) => n <= 24 && updateLog({ sleepHours: n })} />
          </StatTile>
          <StatTile t={{ icon: 'scale', tint: '#E0F2EF', color: '#0E7C70', label: 'Weight', value: showWeight(kg, profile.units).split(' ')[0], unit: imp ? 'lb' : 'kg',
            note: change ? `${change > 0 ? '+' : '−'}${Math.abs(imp ? Math.round(change / KG_PER_LB * 10) / 10 : change)} ${imp ? 'lb' : 'kg'} this week` : log.weightKg ? 'Logged today' : 'Not logged today' }}>
            <QuickEdit label="Log weight" unit={imp ? 'lb' : 'kg'} step={0.1} onSave={(n) => { const w = n * (imp ? KG_PER_LB : 1); if (w >= 25 && w <= 300) updateLog({ weightKg: Math.round(w * 10) / 10 }) }} />
          </StatTile>
        </div>

        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="icon-tile" style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--green-tint)', color: 'var(--green)' }}><Icon name="dumbbell" size={24} /></span>
            <div>
              <p className="eyebrow" style={{ margin: 0 }}>Today's workout</p>
              <h2 style={{ margin: 0, fontSize: 17 }}>{planned.length ? planned.map((w) => w.name).join(', ') : 'Nothing planned'}</h2>
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>{planned.length ? `${planned.reduce((a, w) => a + w.items.length, 0)} exercises` : `Plan your week or pick an exercise`}</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link className="btn-primary" style={{ flex: '1 1 120px' }} to={planned[0] ? `/routines?start=workout:${planned[0].id}` : '/routines'}><Icon name="play" size={18} />{planned.length ? 'Start' : 'Plan week'}</Link>
            <Link className="btn-soft" style={{ flex: '1 1 120px' }} to={planned[0] ? `/routines?start=workout:${planned[0].id}&camera=1` : '/vision-coach'}><Icon name="scan" size={18} />Coach me</Link>
            <Link className="btn-soft" style={{ flex: '1 1 120px' }} to="/routines?log=1"><Icon name="check" size={18} />Log a workout</Link>
          </div>
          {tips.length > 0 && (
            <div className="tip" style={{ display: 'flex', gap: 12 }}>
              <Icon name="bulb" size={20} />
              <div><b>Coach tip.</b> {tips[0]}</div>
            </div>
          )}
        </section>

        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <h2 style={{ margin: 0, fontSize: 17 }}>Today's food</h2>
            <Link to="/meals" style={{ fontSize: 14, textDecoration: 'none' }}>See all</Link>
          </div>
          {todaysMeals.length ? todaysMeals.map((m) => (
            <div key={m.id} className="list-row">
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontWeight: 600 }}>{m.name}</p>
                <p className="muted" style={{ fontSize: 13 }}>{m.type[0].toUpperCase() + m.type.slice(1)}{m.servingSize ? ` · ${m.servingSize}` : ''}</p>
              </div>
              {m.source === 'photo' && <span className="chip">AI photo</span>}
              <b style={{ minWidth: 64, textAlign: 'right' }}>{m.calories} <small className="muted">kcal</small></b>
            </div>
          )) : <p className="muted list-row" style={{ margin: 0 }}>No meals logged yet.</p>}
          <Link className="btn" style={{ marginTop: 8, display: 'flex' }} to="/food"><Icon name="plus" size={18} />Log a meal</Link>
        </section>
      </div>
    </div>
  )
}
