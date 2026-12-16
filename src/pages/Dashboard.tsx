
import { useStore, getLog, today } from '../lib/store'

export default function Dashboard() {
  const profile = useStore('profile')
  const meals = useStore('meals')
  const logs = useStore('logs')

  const currentLog = getLog(today())
  const todaysMeals = meals.filter((meal) => meal.date === today())

  const calories = todaysMeals.reduce(
    (total, meal) => total + meal.calories,
    0
  )

  const calorieTarget = profile?.targets.calories ?? 2000
  const waterTarget = profile?.targets.waterMl ?? 2500
  const stepTarget = profile?.targets.steps ?? 8000

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <p className="eyebrow">YOUR DAILY WELLNESS</p>
          <h1>Today</h1>
          <p>Welcome back, {profile?.name || 'there'}!</p>
        </div>
        <div className="date-label">
          {new Date().toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </div>
      </header>

      <section className="welcome-card">
        <div>
          <p>YOUR WELLNESS JOURNEY</p>
          <h2>Small steps, healthier life.</h2>
          <p>Stay consistent and celebrate your progress.</p>
        </div>
        <span className="welcome-icon">🌿</span>
      </section>

      <section className="dashboard-grid">
        <article className="stat-card">
          <span>🔥 Calories</span>
          <h2>{calories.toLocaleString('en-IN')}</h2>
          <p>Target: {calorieTarget} kcal</p>
        </article>

        <article className="stat-card">
          <span>👟 Steps</span>
          <h2>{currentLog.steps.toLocaleString('en-IN')}</h2>
          <p>Target: {stepTarget.toLocaleString('en-IN')}</p>
        </article>

        <article className="stat-card">
          <span>💧 Water</span>
          <h2>{currentLog.waterMl} ml</h2>
          <p>Target: {waterTarget} ml</p>
        </article>

        <article className="stat-card">
          <span>😴 Sleep</span>
          <h2>{currentLog.sleepHours} hrs</h2>
          <p>Daily sleep tracking</p>
        </article>

        <article className="stat-card">
          <span>⚖️ Weight</span>
          <h2>{profile?.weightKg ?? '--'} kg</h2>
          <p>Current recorded weight</p>
        </article>

        <article className="stat-card">
          <span>📊 Tracking</span>
          <h2>{logs.length} days</h2>
          <p>Days with saved records</p>
        </article>
      </section>

      <section className="activity-card">
        <h2>Today's food</h2>
        <p>{todaysMeals.length} meals recorded today</p>
        <p>{calories} calories consumed</p>
      </section>
    </div>
  )
}
