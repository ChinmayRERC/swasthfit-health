import { useStore } from '../lib/store'

export default function Routine() {
  const workouts = useStore('workouts')

  return (
    <main style={styles.container}>
      <h1>My Routines</h1>
      <p style={styles.subtitle}>
        Your saved workout plans, all in one place.
      </p>

      {workouts.length === 0 ? (
        <section style={styles.empty}>
          <h2>No routines yet</h2>
          <p>Create and save a workout in the Workout Planner first.</p>
        </section>
      ) : (
        <section style={styles.list}>
          {workouts.map((workout) => (
            <article key={workout.id} style={styles.card}>
              <h2>{workout.name}</h2>
              <p>{workout.items.length} exercises</p>

              {workout.items.map((item, index) => (
                <div key={`${item.exerciseId}-${index}`} style={styles.exercise}>
                  <strong>{item.exerciseId.replaceAll('-', ' ')}</strong>
                  <span>
                    {item.sets} sets × {item.reps} reps
                  </span>
                  <small>{item.restSec} seconds rest</small>
                </div>
              ))}
            </article>
          ))}
        </section>
      )}
    </main>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: '850px',
    margin: '30px auto',
    padding: '20px',
    fontFamily: 'Arial, sans-serif',
    color: '#18332b',
  },
  subtitle: {
    color: '#64748b',
    marginBottom: '25px',
  },
  empty: {
    padding: '30px',
    background: '#f1f5f9',
    borderRadius: '12px',
    textAlign: 'center',
  },
  list: {
    display: 'grid',
    gap: '18px',
  },
  card: {
    padding: '22px',
    background: '#ffffff',
    border: '1px solid #dbe5df',
    borderRadius: '14px',
  },
  exercise: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '12px',
    justifyContent: 'space-between',
    padding: '12px 0',
    borderTop: '1px solid #e2e8f0',
  },
}
