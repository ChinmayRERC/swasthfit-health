import { useState } from 'react'
import { EXERCISES } from '../lib/exercises'

export default function Yoga() {
  const [search, setSearch] = useState('')

  const yogaPoses = EXERCISES.filter(
    (item) =>
      item.kind === 'yoga' &&
      item.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <main style={styles.container}>
      <h1>Yoga & Wellness</h1>
      <p style={styles.subtitle}>
        Explore yoga poses and improve your balance, flexibility and strength.
      </p>

      <input
        style={styles.search}
        type="text"
        placeholder="Search yoga poses..."
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      {yogaPoses.length === 0 ? (
        <p style={styles.empty}>No yoga poses found.</p>
      ) : (
        <section style={styles.grid}>
          {yogaPoses.map((pose) => (
            <article key={pose.id} style={styles.card}>
              <span style={styles.tag}>Yoga Pose</span>
              <h2>{pose.name}</h2>

              <p>
                Camera view: <strong>{pose.view}</strong>
              </p>

              <p>
                Tracking: <strong>{pose.hold ? 'Hold position' : 'Pose tracking'}</strong>
              </p>

              <h3>Form guidance</h3>
              {pose.checks.length === 0 ? (
                <p>Maintain a comfortable and steady position.</p>
              ) : (
                <ul>
                  {pose.checks.map((check, index) => (
                    <li key={`${pose.id}-${index}`}>{check.cue}</li>
                  ))}
                </ul>
              )}

              <p style={styles.note}>
                Move slowly and stop if you feel pain or discomfort.
              </p>
            </article>
          ))}
        </section>
      )}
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
    marginBottom: '22px',
  },
  search: {
    width: '100%',
    maxWidth: '450px',
    padding: '12px',
    border: '1px solid #cbd5e1',
    borderRadius: '9px',
    marginBottom: '25px',
    fontSize: '15px',
    boxSizing: 'border-box',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: '18px',
  },
  card: {
    padding: '20px',
    border: '1px solid #dbe5df',
    borderRadius: '14px',
    background: '#ffffff',
  },
  tag: {
    display: 'inline-block',
    background: '#dcfce7',
    color: '#166534',
    padding: '5px 10px',
    borderRadius: '20px',
    fontSize: '12px',
  },
  note: {
    color: '#64748b',
    fontSize: '13px',
    borderTop: '1px solid #e2e8f0',
    paddingTop: '12px',
  },
  empty: {
    padding: '20px',
    background: '#f1f5f9',
    borderRadius: '10px',
  },
}
