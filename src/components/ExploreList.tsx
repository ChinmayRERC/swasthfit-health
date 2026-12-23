// Exercise / yoga library browser (synopsis 5.2): search and filter by category, difficulty and equipment.
import { useMemo, useState } from 'react'
import type { Exercise } from '../types'
import { LIBRARY, MUSCLES } from '../lib/library'
import ExerciseGif from './ExerciseGif'
import Icon from './Icon'
import { chip, grid, muted, row } from './ui'

const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export default function ExploreList({ kind, onOpen }: { kind: Exercise['kind']; onOpen: (id: string) => void }) {
  const items = useMemo(() => LIBRARY.filter((e) => e.kind === kind), [kind])
  const categories = useMemo(() => [...new Set(items.map((e) => e.category))], [items])
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [level, setLevel] = useState('')
  const [muscle, setMuscle] = useState('')
  const [noEquipment, setNoEquipment] = useState(false)
  const [coachOnly, setCoachOnly] = useState(false)

  const shown = items.filter(
    (e) =>
      (!q || `${e.name} ${e.id} ${e.category}`.toLowerCase().includes(q.toLowerCase())) &&
      (!category || e.category === category) &&
      (!level || e.difficulty === level) &&
      (!muscle || e.primary.includes(muscle as never) || e.secondary.includes(muscle as never)) &&
      (!noEquipment || e.equipment.includes('none')) &&
      (!coachOnly || e.hasFormCoach),
  )

  return (
    <div>
      <div style={{ ...row, marginBottom: 12 }}>
        <input type="search" placeholder={kind === 'yoga' ? 'Search poses…' : 'Search exercises…'} value={q}
          onChange={(e) => setQ(e.target.value)} aria-label="Search" style={{ flex: '1 1 200px' }} />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{label(c)}</option>)}
        </select>
        <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Difficulty">
          <option value="">Any level</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
        <select value={muscle} onChange={(e) => setMuscle(e.target.value)} aria-label="Muscle">
          <option value="">Any muscle</option>
          {MUSCLES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
        {kind === 'exercise' && (
          <label><input type="checkbox" checked={noEquipment} onChange={(e) => setNoEquipment(e.target.checked)} /> No equipment</label>
        )}
        <label><input type="checkbox" checked={coachOnly} onChange={(e) => setCoachOnly(e.target.checked)} /> Full form check</label>
      </div>
      <p style={muted}>{shown.length} of {items.length} {kind === 'yoga' ? 'poses and practices' : 'exercises'}</p>
      <div className={kind === 'yoga' ? 'exercise-grid' : undefined} style={kind === 'yoga' ? undefined : grid}>
        {shown.map((e) => e.gifUrl ? (
          <button type="button" key={e.id} className="exercise-tile" onClick={() => onOpen(e.id)}>
            <ExerciseGif url={e.gifUrl} name={e.name} icon="yoga" />
            <span className="exercise-tile-body">
              <b>{e.name}</b>
              <span style={{ ...muted, fontSize: 13 }}>{label(e.category)} · {label(e.difficulty)}</span>
              <span>{e.hasFormCoach && <span style={chip}>Form check</span>}<span style={{ ...chip, background: '#EEF1EB', color: '#3E4E43' }}>{e.rx.sets} × {e.rx.reps ?? `${e.rx.holdSec} s`}</span></span>
            </span>
          </button>
        ) : (
          <button type="button" key={e.id} className="exercise-card" onClick={() => onOpen(e.id)}>
            <span className="icon-tile" style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--green-tint)', color: 'var(--green)' }}><Icon name="dumbbell" size={24} /></span>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <b style={{ fontSize: 16 }}>{e.name}</b>
              <span style={muted}>{label(e.category)} · {label(e.difficulty)} · {e.equipment.join(', ')}</span>
              <span>{e.hasFormCoach && <span style={chip}>Form check</span>}<span style={{ ...chip, background: '#EEF1EB', color: '#3E4E43' }}>{e.rx.sets} × {e.rx.reps ?? `${e.rx.holdSec} s`}</span></span>
            </span>
            <Icon name="chev" />
          </button>
        ))}
      </div>
    </div>
  )
}
