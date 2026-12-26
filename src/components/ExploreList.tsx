// Exercise / yoga library browser (synopsis 5.2). Filters are things to tap: a picture card per pose family,
// a level switch, muscle chips (or the body map) and quick toggles. Every option shows how many results it
// would give, and an empty result says which filter to drop.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Exercise, Muscle } from '../types'
import { LIBRARY, MUSCLES } from '../lib/library'
import ExerciseGif from './ExerciseGif'
import Icon from './Icon'
import MuscleMap from './MuscleMap'
import { chip, grid, muted } from './ui'

const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

type Filters = { q: string; category: string; level: string; muscle: string; noEquipment: boolean; coachOnly: boolean }
const EMPTY: Filters = { q: '', category: '', level: '', muscle: '', noEquipment: false, coachOnly: false }
// Kept while the app is open, so going back from a pose returns to the same filters.
const memory: Partial<Record<Exercise['kind'], Filters>> = {}

/** Family cards: a held frame of a pose that shows the family (tools/library/family_stills.py), animated on hover. */
const FAMILY: Record<string, { name: string; pose: string }> = {
  standing: { name: 'Standing', pose: 'virabhadrasana-2' },
  seated: { name: 'Seated', pose: 'padmasana' },
  supine: { name: 'Lying on back', pose: 'setu-bandhasana' },
  'prone/backbend': { name: 'Backbends', pose: 'bhujangasana' },
  balancing: { name: 'Balance', pose: 'vrikshasana' },
  inversion: { name: 'Upside down', pose: 'sarvangasana' },
  twist: { name: 'Twists', pose: 'ardha-matsyendrasana' },
  pranayama: { name: 'Breathing', pose: 'nadi-shodhana' },
  'arm support': { name: 'Arm balance', pose: 'bakasana' },
  relaxation: { name: 'Relaxation', pose: 'shavasana' },
  flow: { name: 'Flows', pose: 'surya-namaskar' },
  loosening: { name: 'Loosening', pose: 'greeva-sanchalana' },
  'lower body': { name: 'Lower body', pose: 'squat' },
  'upper body': { name: 'Upper body', pose: 'push-up' },
  core: { name: 'Core', pose: 'plank' },
  cardio: { name: 'Cardio', pose: 'jumping-jack' },
  'full body': { name: 'Full body', pose: 'burpee' },
  stretch: { name: 'Stretch', pose: 'arm-circles' },
}
const familyName = (c: string) => FAMILY[c]?.name ?? label(c)
const still = (kind: Exercise['kind'], c: string) => `/library-families/${kind}-${c.replace(/[/ ]/g, '-')}.webp`
const anim = (kind: Exercise['kind'], pose: string) => `/${kind === 'yoga' ? 'yoga' : 'exercise'}-poses/${pose}.webp`

const LEVELS = [
  { id: '', name: 'All levels', bars: 0 },
  { id: 'beginner', name: 'Beginner', bars: 1 },
  { id: 'intermediate', name: 'Intermediate', bars: 2 },
  { id: 'advanced', name: 'Advanced', bars: 3 },
]

const matches = (e: Exercise, f: Filters) =>
  (!f.q.trim() || `${e.name} ${e.id} ${e.category} ${familyName(e.category)}`.toLowerCase().includes(f.q.trim().toLowerCase())) &&
  (!f.category || e.category === f.category) &&
  (!f.level || e.difficulty === f.level) &&
  (!f.muscle || e.primary.includes(f.muscle as Muscle) || e.secondary.includes(f.muscle as Muscle)) &&
  (!f.noEquipment || e.equipment.includes('none')) &&
  (!f.coachOnly || e.hasFormCoach)

function Bars({ n }: { n: number }) {
  return <span className="lf-bars" aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span>
}

/** Still picture; the animation fades in over it while the card is hovered or picked. */
function FamilyFigure({ kind, c, live }: { kind: Exercise['kind']; c: string; live: boolean }) {
  const [ready, setReady] = useState(false)
  const pose = FAMILY[c]?.pose
  if (!pose) return <span className="lf-fig"><Icon name={kind === 'yoga' ? 'yoga' : 'dumbbell'} size={30} /></span>
  return (
    <span className="lf-fig">
      <img src={still(kind, c)} alt="" loading="lazy" decoding="async" />
      {live && <img className={`lf-live${ready ? ' ready' : ''}`} src={anim(kind, pose)} alt="" decoding="async" onLoad={() => setReady(true)} />}
    </span>
  )
}

export default function ExploreList({ kind, onOpen }: { kind: Exercise['kind']; onOpen: (id: string) => void }) {
  const items = useMemo(() => LIBRARY.filter((e) => e.kind === kind), [kind])
  const [f, setF] = useState<Filters>(() => memory[kind] ?? EMPTY)
  const [hover, setHover] = useState('')
  const [mapOpen, setMapOpen] = useState(false)
  const set = (patch: Partial<Filters>) => setF((prev) => (memory[kind] = { ...prev, ...patch }))
  /** How many results there would be with this change. */
  const count = (patch: Partial<Filters>) => items.reduce((n, e) => n + (matches(e, { ...f, ...patch }) ? 1 : 0), 0)
  const shown = items.filter((e) => matches(e, f))
  const families = useMemo(() => {
    const n = new Map<string, number>()
    items.forEach((e) => n.set(e.category, (n.get(e.category) ?? 0) + 1))
    return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c)
  }, [items])
  const muscles = useMemo(() => MUSCLES.filter((m) => items.some((e) => e.primary.includes(m.id) || e.secondary.includes(m.id))), [items])
  const noun = kind === 'yoga' ? 'poses' : 'exercises'

  const active = [
    f.q.trim() && { text: `“${f.q.trim()}”`, clear: { q: '' } },
    f.category && { text: familyName(f.category), clear: { category: '' } },
    f.level && { text: label(f.level), clear: { level: '' } },
    f.muscle && { text: MUSCLES.find((m) => m.id === f.muscle)?.label ?? f.muscle, clear: { muscle: '' } },
    f.coachOnly && { text: 'Form check', clear: { coachOnly: false } },
    f.noEquipment && { text: 'No equipment', clear: { noEquipment: false } },
  ].filter(Boolean) as { text: string; clear: Partial<Filters> }[]
  // When nothing matches: the one filter whose removal brings back the most results.
  const loosen = shown.length ? undefined : active.map((a) => ({ ...a, n: count(a.clear) })).sort((a, b) => b.n - a.n)[0]

  const done = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!mapOpen) return
    done.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMapOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mapOpen])

  return (
    <div>
      <div className="lib-filter">
        <div className="lf-top">
          <div className="lf-search">
            <Icon name="search" size={18} />
            <input type="search" placeholder={kind === 'yoga' ? 'Search poses…' : 'Search exercises…'} value={f.q}
              onChange={(e) => set({ q: e.target.value })} aria-label="Search" style={{ paddingLeft: 42 }} />
          </div>
          <div className="lf-levels" role="group" aria-label="Level">
            {LEVELS.map((l) => {
              const n = count({ level: l.id })
              return (
                <button key={l.id || 'all'} type="button" aria-pressed={f.level === l.id} disabled={!n && f.level !== l.id}
                  onClick={() => set({ level: l.id })} title={`${n} ${noun}`}>
                  {l.bars > 0 && <Bars n={l.bars} />}{l.id ? l.name : <span>All<span className="lf-hide-sm"> levels</span></span>}
                </button>
              )
            })}
          </div>
          <button type="button" className="lf-toggle" aria-pressed={f.coachOnly} onClick={() => set({ coachOnly: !f.coachOnly })}>
            <Icon name="camera" size={16} />Full form check<small>{count({ coachOnly: true })}</small>
          </button>
          {kind === 'exercise' && (
            <button type="button" className="lf-toggle" aria-pressed={f.noEquipment} onClick={() => set({ noEquipment: !f.noEquipment })}>
              No equipment<small>{count({ noEquipment: true })}</small>
            </button>
          )}
        </div>

        <div className="lf-families" role="group" aria-label={kind === 'yoga' ? 'Pose family' : 'Type of exercise'}>
          <button type="button" className="lf-family" aria-pressed={!f.category} onClick={() => set({ category: '' })}>
            <span className="lf-fig lf-all">{count({ category: '' })}</span>
            <span className="lf-name">All</span>
          </button>
          {families.map((c) => {
            const n = count({ category: c })
            const on = f.category === c
            return (
              <button key={c} type="button" className="lf-family" aria-pressed={on} disabled={!n && !on}
                aria-label={`${familyName(c)}, ${n} ${noun}`}
                onClick={() => set({ category: on ? '' : c })} onPointerEnter={() => setHover(c)} onPointerLeave={() => setHover('')}>
                <FamilyFigure kind={kind} c={c} live={on || hover === c} />
                <span className="lf-name">{familyName(c)}</span>
                <span className="lf-count">{n}</span>
              </button>
            )
          })}
        </div>

        <div className="lf-muscles">
          <span className="lf-label">Target</span>
          <div className="lf-chips" role="group" aria-label="Muscle">
            <button type="button" className="lf-chip lf-map" onClick={() => setMapOpen(true)}><Icon name="user" size={14} />Body map</button>
            {muscles.map((m) => {
              const n = count({ muscle: m.id })
              const on = f.muscle === m.id
              return (
                <button key={m.id} type="button" className="lf-chip" aria-pressed={on} disabled={!n && !on} onClick={() => set({ muscle: on ? '' : m.id })}>
                  {m.label}<small>{n}</small>
                </button>
              )
            })}
          </div>
        </div>

        <div className="lf-summary" aria-live="polite">
          <span><b>{shown.length}</b> of {items.length} {kind === 'yoga' ? 'poses and practices' : 'exercises'}</span>
          {active.map((a) => (
            <button key={a.text} type="button" className="lf-active" onClick={() => set(a.clear)} aria-label={`Remove filter ${a.text}`}>
              {a.text}<span aria-hidden="true">✕</span>
            </button>
          ))}
          {active.length > 1 && <button type="button" className="btn-link" onClick={() => set(EMPTY)}>Clear all</button>}
        </div>
      </div>

      {loosen ? (
        <div className="lf-empty">
          <p><b>No {noun} match all of these.</b></p>
          {loosen.n > 0 && (
            <button type="button" className="btn-primary" onClick={() => set(loosen.clear)}>
              Remove “{loosen.text.replace(/[“”]/g, '')}” to see {loosen.n} {loosen.n === 1 ? noun.slice(0, -1) : noun}
            </button>
          )}
          <button type="button" className="btn-soft" onClick={() => set(EMPTY)}>Clear all filters</button>
        </div>
      ) : (
        <div className={kind === 'yoga' ? 'exercise-grid' : undefined} style={kind === 'yoga' ? undefined : grid}>
          {shown.map((e) => e.gifUrl ? (
            <button type="button" key={e.id} className="exercise-tile" onClick={() => onOpen(e.id)}>
              <ExerciseGif url={e.gifUrl} name={e.name} icon="yoga" />
              <span className="exercise-tile-body">
                <b>{e.name}</b>
                <span style={{ ...muted, fontSize: 13 }}>{familyName(e.category)} · {label(e.difficulty)}</span>
                <span>{e.hasFormCoach && <span style={chip}>Form check</span>}<span style={{ ...chip, background: '#EEF1EB', color: '#3E4E43' }}>{e.rx.sets} × {e.rx.reps ?? `${e.rx.holdSec} s`}</span></span>
              </span>
            </button>
          ) : (
            <button type="button" key={e.id} className="exercise-card" onClick={() => onOpen(e.id)}>
              <span className="icon-tile" style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--green-tint)', color: 'var(--green)' }}><Icon name="dumbbell" size={24} /></span>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <b style={{ fontSize: 16 }}>{e.name}</b>
                <span style={muted}>{familyName(e.category)} · {label(e.difficulty)} · {e.equipment.join(', ')}</span>
                <span>{e.hasFormCoach && <span style={chip}>Form check</span>}<span style={{ ...chip, background: '#EEF1EB', color: '#3E4E43' }}>{e.rx.sets} × {e.rx.reps ?? `${e.rx.holdSec} s`}</span></span>
              </span>
              <Icon name="chev" />
            </button>
          ))}
        </div>
      )}

      {mapOpen && (
        <div className="lf-backdrop" onClick={() => setMapOpen(false)}>
          <div className="lf-sheet" role="dialog" aria-modal="true" aria-label="Pick a muscle" onClick={(e) => e.stopPropagation()}>
            <div className="lf-sheet-head">
              <h3>Tap a muscle</h3>
              <button ref={done} type="button" onClick={() => setMapOpen(false)}>Done</button>
            </div>
            <MuscleMap selected={(f.muscle || undefined) as Muscle | undefined}
              onPick={(m) => { set({ muscle: m ?? '' }); if (m) setMapOpen(false) }} />
          </div>
        </div>
      )}
    </div>
  )
}
