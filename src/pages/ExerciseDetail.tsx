import { findRule } from '../lib/exercises'

interface ExerciseDetailProps {
  exerciseId?: string
}

export default function ExerciseDetail({
  exerciseId = 'squat',
}: ExerciseDetailProps) {
  const exercise = findRule(exerciseId)

  if (!exercise) {
    return (
      <main style={styles.page}>
        <h2>Activity not found</h2>
        <p>Please select a valid exercise or yoga pose.</p>
      </main>
    )
  }

  return (
    <main style={styles.page}>
      <p style={styles.eyebrow}>SWASTHFIT FITNESS</p>

      <h1 style={styles.heading}>{exercise.name}</h1>

      <span style={styles.category}>
        {exercise.kind === 'yoga' ? 'YOGA POSE' : 'FITNESS EXERCISE'}
      </span>

      <section style={styles.card}>
        <h2>Activity Overview</h2>

        <div style={styles.row}>
          <span>Activity type</span>
          <strong>{exercise.kind}</strong>
        </div>

        <div style={styles.row}>
          <span>Calories intensity (MET)</span>
          <strong>{exercise.met}</strong>
        </div>

        <div style={styles.row}>
          <span>Recommended camera view</span>
          <strong>{exercise.view}</strong>
        </div>

        <div style={styles.row}>
          <span>Tracking method</span>
          <strong>{exercise.reps ? 'Repetitions' : 'Pose holding'}</strong>
        </div>
      </section>

      <section style={styles.card}>
        <h2>Body Position Requirements</h2>
        <p style={styles.muted}>
          Keep these body joints visible to the AI Vision Coach:
        </p>

        <div style={styles.joints}>
          {exercise.need.map((joint) => (
            <span key={joint} style={styles.joint}>
              {joint}
            </span>
          ))}
        </div>
      </section>

      <section style={styles.card}>
        <h2>Tracking Information</h2>

        {exercise.reps ? (
          <>
            <p>This activity uses repetition tracking.</p>
            <div style={styles.row}>
              <span>Target angle</span>
              <strong>{exercise.reps.target}°</strong>
            </div>
            <div style={styles.row}>
              <span>Partial repetition angle</span>
              <strong>{exercise.reps.partial}°</strong>
            </div>
            <p style={styles.tip}>{exercise.reps.partialCue}</p>
          </>
        ) : (
          <p>
            This activity uses pose detection to identify and track how long
            you maintain the correct position.
          </p>
        )}
      </section>

      <section style={styles.card}>
        <h2>AI Form Correction</h2>

        {exercise.checks.length > 0 ? (
          <ul style={styles.list}>
            {exercise.checks.map((check, index) => (
              <li key={index}>{check.cue}</li>
            ))}
          </ul>
        ) : (
          <p>No additional form correction rules are configured.</p>
        )}
      </section>

      <p style={styles.footer}>
        SwasthFit AI Fitness Assistant
      </p>
    </main>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: '850px',
    margin: '0 auto',
    padding: '30px 20px',
    fontFamily: 'Arial, sans-serif',
    color: '#172033',
  },
  eyebrow: {
    color: '#0d9488',
    fontWeight: 'bold',
    letterSpacing: '2px',
    fontSize: '12px',
  },
  heading: {
    fontSize: '32px',
    marginBottom: '12px',
  },
  category: {
    display: 'inline-block',
    background: '#ccfbf1',
    color: '#0f766e',
    padding: '7px 13px',
    borderRadius: '20px',
    fontSize: '12px',
    fontWeight: 'bold',
  },
  card: {
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '20px',
    marginTop: '20px',
  },
  row: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '15px',
    padding: '12px 0',
    borderBottom: '1px solid #f1f5f9',
    flexWrap: 'wrap',
  },
  muted: {
    color: '#64748b',
  },
  joints: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '9px',
    marginTop: '15px',
  },
  joint: {
    background: '#f0fdfa',
    color: '#0f766e',
    padding: '8px 13px',
    borderRadius: '20px',
    textTransform: 'capitalize',
  },
  tip: {
    background: '#f0fdfa',
    padding: '12px',
    borderRadius: '8px',
    color: '#0f766e',
  },
  list: {
    lineHeight: 2,
    paddingLeft: '22px',
  },
  footer: {
    textAlign: 'center',
    color: '#94a3b8',
    marginTop: '30px',
  },
}
