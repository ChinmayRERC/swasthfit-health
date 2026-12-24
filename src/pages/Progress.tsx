// Progress and analytics (synopsis 5.8): trends for weight, steps, calories burned, workouts, sleep and water,
// weekly WHO activity minutes, BMI and a body map of trained muscle groups.
import { useState } from 'react'
import BarChart from '../components/BarChart'
import BodyMap from '../components/BodyMap'
import { grid, muted, page, row } from '../components/ui'
import { useStore } from '../lib/store'
import { useRemote } from '../lib/useRemote'
import {
  bmi, lastDays, latestWeight, setsPerMuscle, SLEEP_BAND, STEP_GOAL, strengthDays, waterGoalMl, whoMinutes, WHO_WEEKLY_MIN,
} from '../lib/progress'

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function Progress() {
  const [range, setRange] = useState<7 | 30>(7)
  const profile = useStore('profile')
  const logs = useStore('logs')
  const sessions = useStore('sessions')

  const days = lastDays(range)
  const week = lastDays(7)
  const labels = days.map((d) => (range === 7 ? DAY[new Date(`${d}T12:00`).getDay()] : String(Number(d.slice(8)))))
  const log = (d: string) => logs.find((l) => l.date === d)
  const onDay = (d: string) => sessions.filter((s) => s.date === d)
  const weekSessions = sessions.filter((s) => s.date >= week[0])
  useRemote(sessions.filter((s) => s.date >= days[0]).flatMap((s) => s.sets.map((x) => x.exerciseId))) // names and muscles for the body map

  const weightKg = latestWeight(logs, profile)
  const b = bmi(weightKg ?? 0, profile?.incomplete ? 0 : profile?.heightCm ?? 0)
  const who = whoMinutes(weekSessions, weightKg ?? 65)
  const strong = strengthDays(weekSessions)
  const stepGoal = profile?.targets?.steps || STEP_GOAL
  const waterGoal = waterGoalMl(profile)

  return (
    <section style={page}>
      <div style={{ ...row, justifyContent: 'space-between' }}>
        <div><p className="eyebrow" style={{ margin: 0 }}>Your trends</p><h1 style={{ margin: 0 }}>Progress</h1></div>
        <div role="tablist" aria-label="Range" style={{ margin: 0, minWidth: 220 }}>
          {([7, 30] as const).map((n) => (
            <button key={n} role="tab" aria-selected={range === n} onClick={() => setRange(n)}>{n} days</button>
          ))}
        </div>
      </div>

      <section className="hero" style={{ margin: '16px 0 12px', display: 'grid', gap: 10 }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#C9DDD0' }}>WHO activity this week</p>
        <p style={{ margin: 0, fontSize: 30, fontWeight: 800 }}>{who} <span style={{ fontSize: 16, fontWeight: 600, color: '#C9DDD0' }}>of {WHO_WEEKLY_MIN} min</span></p>
        <div className="bar" style={{ height: 10, background: 'rgba(255,255,255,.14)' }}><span style={{ width: `${Math.min(100, (who / WHO_WEEKLY_MIN) * 100)}%`, background: 'var(--saffron)' }} /></div>
        <p style={{ margin: 0, fontSize: 13, color: '#C9DDD0' }}>
          {who >= WHO_WEEKLY_MIN ? 'Weekly minimum reached. WHO suggests 150–300 min.' : `${WHO_WEEKLY_MIN - who} more minutes reaches the WHO weekly minimum.`} Vigorous minutes count twice.
        </p>
      </section>
      <div className="stat-grid" style={{ marginBottom: 12 }}>
        <section className="stat-card">
          <h2>Strength days</h2>
          <p className="stat-value">{strong} <small>/ 2 goal</small></p>
          <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: strong >= 2 ? '#1F8A4C' : 'var(--muted)' }}>{strong >= 2 ? 'Goal met' : 'WHO: 2 or more days a week'}</p>
        </section>
        <section className="stat-card">
          <h2>BMI</h2>
          {b ? <>
            <p className="stat-value">{b.value}</p>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: b.indian === 'Normal' ? '#1F8A4C' : '#A04E07' }}>{b.indian} (Asian cut-offs)</p>
          </> : <p className="muted" style={{ margin: 0, fontSize: 13 }}>Add height and weight in Profile.</p>}
        </section>
      </div>

      <div style={grid}>
        <BarChart title="Weight" unit="kg" labels={labels} values={days.map((d) => log(d)?.weightKg)} line color="#0E7C70" />
        <BarChart title="Steps" unit="steps" labels={labels} values={days.map((d) => log(d)?.steps)} goal={stepGoal} />
        <BarChart title="Calories burned" unit="kcal" labels={labels} color="#E89A2B"
          values={days.map((d) => onDay(d).reduce((t, s) => t + s.caloriesBurned, 0) || undefined)} />
        <BarChart title="Workout time" unit="min" labels={labels} color="#6A5ACD"
          values={days.map((d) => Math.round(onDay(d).reduce((t, s) => t + s.durationSec, 0) / 60) || undefined)} />
        <BarChart title="Sleep" unit="h" labels={labels} values={days.map((d) => log(d)?.sleepHours || undefined)} band={SLEEP_BAND} color="#5B4BC4" />
        <BarChart title="Water" unit="ml" labels={labels} values={days.map((d) => log(d)?.waterMl || undefined)} goal={waterGoal} color="#2F7FD8" />
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <h3 style={{ marginTop: 0 }}>Muscles trained this week</h3>
        <BodyMap sets={setsPerMuscle(weekSessions)} />
        <p style={muted}>1 set for each main muscle, ½ for muscles that also work. About 10+ sets per muscle a week builds muscle (ACSM 2026).</p>
      </div>

      <p style={muted}>
        Goals: steps {stepGoal.toLocaleString('en-IN')}/day (Paluch et al. 2022), sleep 7–9 h (AASM), water ≈ {waterGoal / 1000} L from drinks
        (National Academies). Calories are estimates (MET × weight × time) and tend to run high. General guidance, not medical advice.
      </p>
    </section>
  )
}
