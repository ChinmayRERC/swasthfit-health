import { useState } from 'react'
import { EXERCISES } from '../lib/exercises'

type Filter = 'all' | 'exercise' | 'yoga'

export default function Explore() {
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')

  const filteredExercises = EXERCISES.filter((item) => {
    const matchesFilter = filter === 'all' || item.kind === filter
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase())
    return matchesFilter && matchesSearch
  })

  return (
    <main style={styles.page}>
      <header>
        <p style={styles.eyebrow}>SWASTHFIT FITNESS</p>
        <h1 style={styles.heading}>Explore & Discover</h1>
        <p style={styles.subtitle}>
          Find exercises and yoga poses for your fitness journey.
        </p>
      </header>

      <input
        type="text"
        placeholder="Search exercises or yoga poses..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={styles.search}
      />

      <div style={styles.filters}>
        {(['all', 'exercise', 'yoga'] as Filter[]).map((item) => (
          <button
            key={item}
            onClick={() => setFilter(item)}
            style={{
              ...styles.filterButton,
              ...(filter === item ? styles.activeFilter : {}),
            }}
          >
            {item === 'all' ? 'All' : item === 'exercise' ? 'Exercises' : 'Yoga'}
          </button>
        ))}
      </div>

      <p style={styles.count}>
        Showing {filteredExercises.length} activities
      </p>

      <section style={styles.grid}>
        {filteredExercises.map((item) => (
          <article key={item.id} style={styles.card}>
            <div style={styles.cardTop}>
              <span style={styles.category}>
                {item.kind === 'yoga' ? 'YOGA' : 'EXERCISE'}
              </span>
              <span style={styles.met}>{item.met} MET</span>
            </div>

            <h2 style={styles.cardTitle}>{item.name}</h2>

            <p style={styles.description}>
              {item.reps ? 'Repetition-based activity' : 'Pose and hold activity'}
            </p>

            <div style={styles.details}>
              <span>Camera: {item.view}</span>
              <span>{item.reps ? 'Rep tracking' : 'Hold tracking'}</span>
            </div>

            <div style={styles.tips}>
              <strong>Form guidance</strong>
              {item.checks.length > 0 ? (
                <ul>
                  {item.checks.slice(0, 2).map((check, index) => (
                    <li key={index}>{check.cue}</li>
                  ))}
                </ul>
              ) : (
                <p>No additional form checks.</p>
              )}
            </div>
          </article>
        ))}
      </section>

      {filteredExercises.length === 0 && (
        <p style={styles.empty}>No matching activities found.</p>
      )}
    </main>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: '1100px',
    margin: '0 auto',
    padding: '32px 20px',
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
    marginBottom: '8px',
  },
  subtitle: {
    color: '#64748b',
    marginBottom: '28px',
  },
  search: {
    width: '100%',
    maxWidth: '500px',
    padding: '13px',
    border: '1px solid #cbd5e1',
    borderRadius: '9px',
    fontSize: '15px',
    boxSizing: 'border-box',
  },
  filters: {
    display: 'flex',
    gap: '10px',
    marginTop: '20px',
    flexWrap: 'wrap',
  },
  filterButton: {
    padding: '10px 20px',
    border: '1px solid #cbd5e1',
    borderRadius: '20px',
    background: '#ffffff',
    cursor: 'pointer',
  },
  activeFilter: {
    background: '#0d9488',
    color: '#ffffff',
    borderColor: '#0d9488',
  },
  count: {
    color: '#64748b',
    marginTop: '24px',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '18px',
    marginTop: '16px',
  },
  card: {
    border: '1px solid #e2e8f0',
    borderRadius: '14px',
    padding: '20px',
    background: '#ffffff',
    boxShadow: '0 3px 12px rgba(0,0,0,0.04)',
  },
  cardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  category: {
    color: '#0d9488',
    fontSize: '11px',
    fontWeight: 'bold',
  },
  met: {
    color: '#64748b',
    fontSize: '12px',
  },
  cardTitle: {
    fontSize: '19px',
    marginBottom: '8px',
  },
  description: {
    color: '#64748b',
    fontSize: '13px',
  },
  details: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    fontSize: '12px',
    color: '#475569',
    marginTop: '16px',
  },
  tips: {
    background: '#f0fdfa',
    padding: '12px',
    borderRadius: '9px',
    marginTop: '18px',
    fontSize: '13px',
  },
  empty: {
    textAlign: 'center',
    padding: '40px',
    color: '#64748b',
  },
}
