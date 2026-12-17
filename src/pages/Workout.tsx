import { useState } from 'react'
import { EXERCISES } from '../lib/exercises'
import { newId, upsert, useStore } from '../lib/store'
import type { WorkoutItem } from '../types'

export default function Workout() {
  const workouts = useStore('workouts')

  const [name, setName] = useState('My Workout')
  const [exerciseId, setExerciseId] = useState(EXERCISES[0].id)
  const [sets, setSets] = useState(3)
  const [reps, setReps] = useState(12)
  const [restSec, setRestSec] = useState(60)
  const [items, setItems] = useState<WorkoutItem[]>([])

  const exercises = EXERCISES.filter((item) => item.kind === 'exercise')

  function addExercise() {
    setItems((current) => [
      ...current,
      { exerciseId, sets, reps, restSec },
    ])
  }

  function removeExercise(index: number) {
    setItems((current) => current.filter((_, i) => i !== index))
  }

  function saveWorkout() {
    if (!name.trim() || items.length === 0) {
      alert('Enter a workout name and add at least one exercise.')
      return
    }

    upsert('workouts', {
      id: newId(),
      name: name.trim(),
      items,
    })

    setItems([])
    setName('My Workout')
    alert('Workout plan saved successfully!')
  }

  return (
    <main style={styles.page}>
      <p style={styles.eyebrow}>SWASTHFIT FITNESS</p>
      <h1 style={styles.heading}>Workout Planner</h1>
      <p style={styles.subtitle}>
        Create and save your personal workout plans.
      </p>

      <section style={styles.card}>
        <h2>1. Workout Details</h2>

        <label style={styles.label}>Workout name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={styles.input}
          placeholder="Enter workout name"
        />

        <label style={styles.label}>Choose exercise</label>
        <select
          value={exerciseId}
          onChange={(e) => setExerciseId(e.target.value)}
          style={styles.input}
        >
          {exercises.map((exercise) => (
            <option key={exercise.id} value={exercise.id}>
              {exercise.name}
            </option>
          ))}
        </select>

        <div style={styles.fields}>
          <div>
            <label style={styles.label}>Sets</label>
            <input
              type="number"
              min="1"
              max="20"
              value={sets}
              onChange={(e) => setSets(Math.max(1, Number(e.target.value)))}
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Repetitions</label>
            <input
              type="number"
              min="1"
              max="100"
              value={reps}
              onChange={(e) => setReps(Math.max(1, Number(e.target.value)))}
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Rest (seconds)</label>
            <input
              type="number"
              min="0"
              max="600"
              value={restSec}
              onChange={(e) => setRestSec(Math.max(0, Number(e.target.value)))}
              style={styles.input}
            />
          </div>
        </div>

        <button onClick={addExercise} style={styles.addButton}>
          + Add Exercise
        </button>
      </section>

      <section style={styles.card}>
        <h2>2. Your Workout Exercises</h2>

        {items.length === 0 ? (
          <p style={styles.muted}>No exercises added yet.</p>
        ) : (
          items.map((item, index) => {
            const exercise = EXERCISES.find((e) => e.id === item.exerciseId)

            return (
              <div key={index} style={styles.exerciseRow}>
                <div>
                  <strong>{exercise?.name ?? item.exerciseId}</strong>
                  <p style={styles.muted}>
                    {item.sets} sets × {item.reps} reps · {item.restSec}s rest
                  </p>
                </div>

                <button
                  onClick={() => removeExercise(index)}
                  style={styles.removeButton}
                >
                  Remove
                </button>
              </div>
            )
          })
        )}

        <button
          onClick={saveWorkout}
          disabled={items.length === 0 || !name.trim()}
          style={{
            ...styles.saveButton,
            opacity: items.length === 0 || !name.trim() ? 0.5 : 1,
          }}
        >
          Save Workout Plan
        </button>
      </section>

      <section style={styles.card}>
        <h2>3. Saved Workout Plans</h2>

        {workouts.length === 0 ? (
          <p style={styles.muted}>No saved workout plans yet.</p>
        ) : (
          workouts.map((workout) => (
            <div key={workout.id} style={styles.savedRow}>
              <strong>{workout.name}</strong>
              <span>{workout.items.length} exercises</span>
            </div>
          ))
        )}
      </section>
    </main>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: '900px',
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
  heading: { fontSize: '32px', marginBottom: '8px' },
  subtitle: { color: '#64748b', marginBottom: '25px' },
  card: {
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    padding: '22px',
    marginBottom: '20px',
  },
  label: {
    display: 'block',
    fontWeight: 'bold',
    fontSize: '13px',
    marginTop: '16px',
    marginBottom: '7px',
  },
  input: {
    width: '100%',
    padding: '11px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    boxSizing: 'border-box',
  },
  fields: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
    gap: '12px',
  },
  addButton: {
    marginTop: '20px',
    padding: '12px 20px',
    background: '#0f766e',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
  },
  exerciseRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    padding: '13px 0',
    borderBottom: '1px solid #e2e8f0',
  },
  muted: { color: '#64748b', fontSize: '13px' },
  removeButton: {
    color: '#dc2626',
    background: '#fee2e2',
    border: 'none',
    padding: '8px 12px',
    borderRadius: '7px',
    cursor: 'pointer',
  },
  saveButton: {
    width: '100%',
    marginTop: '20px',
    padding: '13px',
    background: '#0d9488',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
  },
  savedRow: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '13px 0',
    borderBottom: '1px solid #e2e8f0',
  },
}
