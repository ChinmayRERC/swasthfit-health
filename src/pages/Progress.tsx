// Progress and analytics (synopsis 5.8): trends for weight, steps, calories burned, workouts, sleep and water,
// weekly WHO activity minutes, BMI and a body map of trained muscle groups.
import { useState } from 'react'
import BarChart from '../components/BarChart'
import BodyMap from '../components/BodyMap'
import { card, grid, muted, page, row } from '../components/ui'
import { useStore } from '../lib/store'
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

  const weightKg = latestWeight(logs, profile)
  const b = bmi(weightKg ?? 0, profile?.heightCm ?? 0)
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

      <div style={{ ...grid, margin: '12px 0' }}>
        <div style={card}>
          <b>WHO activity this week</b>
          <div style={{ fontSize: 28, fontWeight: 700 }}>{who} / {WHO_WEEKLY_MIN} min</div>
          <progress value={Math.min(who, WHO_WEEKLY_MIN)} max={WHO_WEEKLY_MIN} style={{ width: '100%' }} />
          <div style={muted}>Moderate minutes count once, vigorous twice. WHO: 150–300 min a week.</div>
        </div>
        <div style={card}>
          <b>Strength days this week</b>
          <div style={{ fontSize: 28, fontWeight: 700 }}>{strong} / 2</div>
          <div style={muted}>WHO: muscle-strengthening on 2 or more days a week.</div>
        </div>
        <div style={card}>
          <b>BMI</b>
          {b ? (
            <>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{b.value}</div>
              <div>{b.indian} (Asian Indian scale)</div>
              <div style={muted}>WHO global scale: {b.who}. Indian cut-offs: normal 18–22.9, overweight 23–24.9, obese 25+.</div>
            </>
          ) : <div style={muted}>Add your height and weight in your profile.</div>}
        </div>
      </div>

      <div style={grid}>
        <BarChart title="Weight" unit="kg" labels={labels} values={days.map((d) => log(d)?.weightKg)} line color="#2563eb" />
        <BarChart title="Steps" unit="steps" labels={labels} values={days.map((d) => log(d)?.steps)} goal={stepGoal} />
        <BarChart title="Calories burned" unit="kcal" labels={labels} color="#ea580c"
          values={days.map((d) => onDay(d).reduce((t, s) => t + s.caloriesBurned, 0) || undefined)} />
        <BarChart title="Workout time" unit="min" labels={labels} color="#7c3aed"
          values={days.map((d) => Math.round(onDay(d).reduce((t, s) => t + s.durationSec, 0) / 60) || undefined)} />
        <BarChart title="Sleep" unit="h" labels={labels} values={days.map((d) => log(d)?.sleepHours || undefined)} band={SLEEP_BAND} color="#0891b2" />
        <BarChart title="Water" unit="ml" labels={labels} values={days.map((d) => log(d)?.waterMl || undefined)} goal={waterGoal} color="#0284c7" />
      </div>

      <div style={{ ...card, marginTop: 12 }}>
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
