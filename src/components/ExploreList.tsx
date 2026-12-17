// Exercise / yoga library browser: search, tappable body map, demo-video row, muscle chips, equipment and
// level filters, and photo cards. Layout follows the chinnu-healthai "movement library".
import { useMemo, useRef, useState } from 'react'
import type { Exercise, Muscle } from '../types'
import { LIBRARY, MUSCLES } from '../lib/library'
import { DEMOS, thumbnailUrl } from '../lib/demos'
import { photoUrl } from '../lib/photos'
import { useStore } from '../lib/store'
import AnatomyFigure, { type BodyGender } from './AnatomyFigure'
import Icon from './Icon'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const muscleLabel = (id: Muscle) => MUSCLES.find((m) => m.id === id)?.label ?? id

/** Group free-text equipment into a few filters. */
function gear(e: Exercise): 'dumbbell' | 'band' | 'bodyweight' {
  const all = e.equipment.join(' ').toLowerCase()
  if (all.includes('dumbbell') && !all.includes('optional')) return 'dumbbell'
  if (/\bband\b/.test(all) && !all.includes('optional') && !all.includes('none')) return 'band'
  return 'bodyweight'
}
const GEAR_LABEL = { bodyweight: 'Bodyweight', dumbbell: 'Dumbbell', band: 'Band' }

/** Photo of a real person: exercise photo, else the demo video's own frame. */
const cover = (e: Exercise) => photoUrl(e.id) ?? (DEMOS[e.id] ? thumbnailUrl(DEMOS[e.id].video) : undefined)

export default function ExploreList({ kind, onOpen }: { kind: Exercise['kind']; onOpen: (id: string) => void }) {
  const items = useMemo(() => LIBRARY.filter((e) => e.kind === kind), [kind])
  const profileGender = useStore('profile')?.gender
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<Muscle | ''>('')
  const [equipment, setEquipment] = useState('')
  const [level, setLevel] = useState('')
  const [gender, setGender] = useState<BodyGender>(profileGender === 'female' ? 'female' : 'male')
  const results = useRef<HTMLElement>(null)

  const muscles = useMemo(
    () => MUSCLES.filter((m) => items.some((e) => e.primary.includes(m.id) || e.secondary.includes(m.id))),
    [items],
  )
  const demos = items.filter((e) => DEMOS[e.id])
  const shown = items
    .filter(
      (e) =>
        (!q || `${e.name} ${e.id} ${e.category} ${e.primary.join(' ')}`.toLowerCase().includes(q.toLowerCase())) &&
        (!muscle || e.primary.includes(muscle) || e.secondary.includes(muscle)) &&
        (!equipment || gear(e) === equipment) &&
        (!level || e.difficulty === level),
    )
    // Real photos and videos first, then by name.
    .sort((a, b) => Number(!!cover(b)) - Number(!!cover(a)) || Number(!!DEMOS[b.id]) - Number(!!DEMOS[a.id]))

  function pickMuscle(m: Muscle | '') {
    setMuscle(m)
    if (m) setTimeout(() => results.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
  }
  const clear = () => { setQ(''); setMuscle(''); setEquipment(''); setLevel('') }
  const noun = kind === 'yoga' ? 'poses and practices' : 'exercises'

  return (
    <div className="explore">
      <section className="explore-hero">
        <div className="explore-copy">
          <p className="eyebrow">{kind === 'yoga' ? 'The yoga library' : 'The movement library'}</p>
          <h2 className="explore-title">Find a movement <em>that fits your day.</em></h2>
          <p className="explore-lede">
            {items.length} {noun} with real demos, simple steps and filters. Start with a video or tap a body area.
          </p>
          <label className="explore-search">
            <Icon name="search" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)}
              placeholder={kind === 'yoga' ? 'Search pose or muscle' : 'Search exercise or muscle'} aria-label="Search" />
          </label>
          <div className="explore-meta">
            <span><b>{shown.length}</b> matching</span>
            <span><b>{demos.length}</b> video demos</span>
            <span><b>{items.filter((e) => e.hasFormCoach).length}</b> camera-guided</span>
          </div>
        </div>
        <div className="body-card">
          <div className="body-toggle" role="group" aria-label="Body figure">
            {(['male', 'female'] as const).map((g) => (
              <button key={g} type="button" aria-pressed={gender === g} className={gender === g ? 'on' : ''} onClick={() => setGender(g)}>
                {cap(g)}
              </button>
            ))}
          </div>
          <div className="body-pair">
            {(['Front', 'Back'] as const).map((v) => (
              <div key={v} className="body-view">
                <span>{v}</span>
                <AnatomyFigure gender={gender} view={v} selected={muscle} onSelect={pickMuscle} label={muscleLabel} />
              </div>
            ))}
          </div>
          <div className="body-foot">
            <small>{muscle ? `Showing ${muscleLabel(muscle)}` : 'Tap a muscle to filter'}</small>
            {muscle && <button type="button" onClick={() => setMuscle('')}>Clear ✕</button>}
          </div>
        </div>
      </section>

      {demos.length > 0 && (
        <section className="demo-strip-section">
          <div className="section-head">
            <div><p className="eyebrow">Real-person demos</p><h2>Watch before you try</h2></div>
            <span className="muted-note">▶ {demos.length} videos</span>
          </div>
          <div className="demo-strip">
            {demos.map((e) => (
              <button type="button" key={e.id} className="demo-card" onClick={() => onOpen(e.id)} aria-label={`Watch ${e.name} demo`}>
                <span className="demo-img">
                  <img src={thumbnailUrl(DEMOS[e.id].video)} alt="" loading="lazy" />
                  <span className="play" aria-hidden>▶</span>
                </span>
                <b>{e.name}</b>
                <small>{e.primary[0] ? muscleLabel(e.primary[0]) : cap(e.category)}</small>
              </button>
            ))}
          </div>
        </section>
      )}

      <section ref={results} className="library">
        <div className="muscle-chips" role="group" aria-label="Filter by muscle">
          <button type="button" className={!muscle ? 'on' : ''} aria-pressed={!muscle} onClick={() => setMuscle('')}>All</button>
          {muscles.map((m) => (
            <button type="button" key={m.id} className={muscle === m.id ? 'on' : ''} aria-pressed={muscle === m.id}
              onClick={() => setMuscle(muscle === m.id ? '' : m.id)}>{m.label}</button>
          ))}
        </div>
        <div className="filter-row">
          {kind === 'exercise' && (
            <select value={equipment} onChange={(e) => setEquipment(e.target.value)} aria-label="Equipment">
              <option value="">Any equipment</option>
              {Object.entries(GEAR_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          )}
          <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Level">
            <option value="">Any level</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          {(q || muscle || equipment || level) && <button type="button" className="text-btn" onClick={clear}>↺ Clear filters</button>}
        </div>

        {shown.length === 0 ? (
          <div className="empty">
            <p>No {noun} match those filters.</p>
            <button type="button" onClick={clear}>Reset filters</button>
          </div>
        ) : (
          <div className="library-grid">
            {shown.map((e) => {
              const img = cover(e)
              return (
                <button type="button" key={e.id} className="library-card" onClick={() => onOpen(e.id)}>
                  <span className="library-media">
                    {img ? <img src={img} alt={`${e.name} demonstrated by a real person`} loading="lazy" /> : (
                      <span className="library-fallback"><Icon name={kind === 'yoga' ? 'yoga' : 'dumbbell'} size={36} /></span>
                    )}
                    {DEMOS[e.id] && <span className="media-badge">▶ Demo</span>}
                  </span>
                  <span className="library-body">
                    <span className="badges">
                      <span className="badge muscle">{e.primary[0] ? muscleLabel(e.primary[0]) : cap(e.category)}</span>
                      {DEMOS[e.id] && <span className="badge">▶ Video</span>}
                      {e.hasFormCoach && <span className="badge">Camera</span>}
                    </span>
                    <b className="library-name">{e.name}</b>
                    <span className="library-sub">
                      {e.primary.slice(0, 2).map(muscleLabel).join(' · ')}
                      {e.secondary.length > 0 && ` + ${e.secondary.length}`}
                    </span>
                    <span className="library-foot">
                      <span>{cap(e.difficulty)}</span>
                      <span>{kind === 'yoga' ? cap(e.category) : GEAR_LABEL[gear(e)]}</span>
                      <span className="arrow" aria-hidden>→</span>
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
