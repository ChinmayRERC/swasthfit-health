import { useStore } from '../lib/store'

export default function Progress() {
  const sessions = useStore('sessions')
  const logs = useStore('logs')

  const totalWorkouts = sessions.length

  const totalMinutes = Math.round(
    sessions.reduce((total, session) => total + session.durationSec, 0) / 60
  )

  const totalCalories = Math.round(
    sessions.reduce((total, session) => total + session.caloriesBurned, 0)
  )

  const recentSessions = [...sessions].sort((a, b) =>
    `${b.date} ${b.startedAt}`.localeCompare(`${a.date} ${a.startedAt}`)
  )

  const latestLog = [...logs].sort((a, b) =>
    b.date.localeCompare(a.date)
  )[0]

  function formatDate(date: string) {
    return new Date(`${date}T00:00:00`).toLocaleDateString()
  }

  return (
    <main style={styles.container}>
      <h1>My Progress</h1>
      <p style={styles.subtitle}>
        Track your fitness journey and celebrate your achievements.
      </p>

      <section style={styles.stats}>
        <article style={styles.statCard}>
          <h3>Completed Workouts</h3>
          <strong>{totalWorkouts}</strong>
        </article>

        <article style={styles.statCard}>
          <h3>Workout Minutes</h3>
          <strong>{totalMinutes}</strong>
        </article>

        <article style={styles.statCard}>
          <h3>Calories Burned</h3>
          <strong>{totalCalories}</strong>
        </article>
      </section>

      <section style={styles.section}>
        <h2>Daily Activity</h2>

        {latestLog ? (
          <div style={styles.activityGrid}>
            <div style={styles.activityCard}>
              <span>Water Intake</span>
              <strong>{latestLog.waterMl} ml</strong>
            </div>

            <div style={styles.activityCard}>
              <span>Steps</span>
              <strong>{latestLog.steps}</strong>
            </div>

            <div style={styles.activityCard}>
              <span>Sleep</span>
              <strong>{latestLog.sleepHours} hours</strong>
            </div>

            <p style={styles.note}>
              Latest recorded date: {formatDate(latestLog.date)}
            </p>
          </div>
        ) : (
          <p style={styles.empty}>
            No daily activity records available yet.
          </p>
        )}
      </section>

      <section style={styles.section}>
        <h2>Recent Workout History</h2>

        {recentSessions.length === 0 ? (
          <p style={styles.empty}>
            No completed workouts yet. Complete a workout using the AI Vision
            Coach to see your progress here.
          </p>
        ) : (
          <div style={styles.history}>
            {recentSessions.map((session) => (
              <article key={session.id} style={styles.historyCard}>
                <div>
                  <strong>{formatDate(session.date)}</strong>
                  <p>
                    {session.source === 'vision-coach'
                      ? 'AI Vision Coach'
                      : 'Workout Player'}
                  </p>
                </div>

                <div style={styles.historyStats}>
                  <span>{Math.round(session.durationSec / 60)} min</span>
                  <span>{Math.round(session.caloriesBurned)} kcal</span>
                  <span>{session.sets.length} sets</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: '1000px',
    margin: '30px auto',
    padding: '20px',
    fontFamily: 'Arial, sans-serif',
    color: '#18332b',
  },
  subtitle: {
    color: '#64748b',
    marginBottom: '25px',
  },
  stats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '15px',
  },
  statCard: {
    padding: '22px',
    background: '#dcfce7',
    borderRadius: '14px',
  },
  section: {
    marginTop: '32px',
  },
  activityGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '12px',
  },
  activityCard: {
    padding: '18px',
    background: '#f1f5f9',
    borderRadius: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  note: {
    color: '#64748b',
    fontSize: '13px',
  },
  empty: {
    padding: '20px',
    background: '#f1f5f9',
    borderRadius: '12px',
    color: '#64748b',
  },
  history: {
    display: 'grid',
    gap: '12px',
  },
  historyCard: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    padding: '18px',
    border: '1px solid #dbe5df',
    borderRadius: '12px',
  },
  historyStats: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '14px',
    fontSize: '14px',
  },
}
