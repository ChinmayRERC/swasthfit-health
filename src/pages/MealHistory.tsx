// Meal history (synopsis 5.2): every logged meal, grouped by day, with daily totals.
import { Link } from 'react-router-dom'
import { remove, useStore } from '../lib/store'

export default function MealHistory() {
  const meals = useStore('meals')
  const target = useStore('profile')?.targets.calories
  const days = [...new Set(meals.map((m) => m.date))].sort().reverse()
  const fmt = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <p className="eyebrow">NUTRITION</p>
          <h1>Meal History</h1>
          <p>{meals.length} meals logged</p>
        </div>
        <Link to="/food">+ Log a meal</Link>
      </header>

      {!days.length && <section className="activity-card" style={{ marginTop: 0 }}><p>No meals yet. <Link to="/food">Log your first meal</Link>.</p></section>}
      {days.map((d) => {
        const list = meals.filter((m) => m.date === d).sort((a, b) => a.time.localeCompare(b.time))
        const kcal = list.reduce((t, m) => t + m.calories, 0)
        const g = (k: 'proteinG' | 'carbsG' | 'fatG' | 'fiberG') => list.reduce((t, m) => t + m[k], 0)
        return (
          <section key={d} className="activity-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ margin: 0 }}>{fmt(d)}</h2>
              <b>{kcal.toLocaleString('en-IN')} kcal{target ? ` / ${target.toLocaleString('en-IN')}` : ''}</b>
            </div>
            <p>Protein {g('proteinG')} g · Carbs {g('carbsG')} g · Fat {g('fatG')} g · Fibre {g('fiberG')} g</p>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead><tr style={{ textAlign: 'left' }}><th>Time</th><th>Meal</th><th>Food</th><th>kcal</th><th>P/C/F (g)</th><th /></tr></thead>
              <tbody>
                {list.map((m) => (
                  <tr key={m.id} style={{ borderTop: '1px solid #e8eee9' }}>
                    <td>{m.time}</td>
                    <td>{m.type}</td>
                    <td>{m.name}{m.servingSize ? ` (${m.servingSize})` : ''}{m.source === 'photo' ? ' 📷' : ''}</td>
                    <td>{m.calories}</td>
                    <td>{m.proteinG}/{m.carbsG}/{m.fatG}</td>
                    <td><button onClick={() => confirm(`Delete ${m.name}?`) && remove('meals', m.id)} aria-label={`Delete ${m.name}`}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )
      })}
    </div>
  )
}
