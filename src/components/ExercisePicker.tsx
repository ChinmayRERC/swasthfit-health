// Pick exercises by picture: Basics and yoga (instant, offline) or the full 1,500-exercise library (online).
// Used by the routine builder, the workout log and the camera coach.
import { useEffect, useMemo, useState } from 'react'
import type { Exercise, Muscle } from '../types'
import { MUSCLE_PART, searchExercises, type Page } from '../lib/exercisedb'
import { LIBRARY, MUSCLES } from '../lib/library'
import ExerciseGif from './ExerciseGif'
import Icon from './Icon'
import { muted, row } from './ui'

type Source = 'all' | 'exercise' | 'yoga' | 'library'
const SOURCES: { id: Source; label: string }[] = [
  { id: 'all', label: 'Popular' }, { id: 'exercise', label: 'Basics' }, { id: 'yoga', label: 'Yoga' }, { id: 'library', label: 'All 1,500' },
]
const muscleLabel = (e: Exercise) => e.primary.map((m) => MUSCLES.find((x) => x.id === m)?.label).filter(Boolean).slice(0, 2).join(', ') || e.category

/** Good first picks, in order: easy to film and to learn. */
export const POPULAR = ['squat', 'push-up', 'plank', 'lunge', 'glute-bridge', 'jumping-jack', 'vrikshasana', 'virabhadrasana-2',
  'adho-mukha-svanasana', 'bhujangasana', 'utkatasana', 'trikonasana', 'wall-sit', 'high-knees', 'sit-up', 'surya-namaskar']

interface Props {
  onPick: (e: Exercise) => void
  /** Ids already chosen: shown with a tick. */
  picked?: string[]
  /** How many tiles to show before "Show more" (local lists). */
  limit?: number
  /** Only exercises for this muscle (from the muscle map). */
  muscle?: Muscle
}

export function Tile({ e, onClick, picked, small }: { e: Exercise; onClick: () => void; picked?: boolean; small?: boolean }) {
  return (
    <button type="button" className={`exercise-tile${picked ? ' picked' : ''}`} onClick={onClick} aria-pressed={picked} style={{ position: 'relative' }}>
      {picked && <span className="tile-check"><Icon name="check" size={16} /></span>}
      <ExerciseGif url={e.gifUrl} name={e.name} icon={e.kind === 'yoga' ? 'yoga' : 'dumbbell'} />
      <span className="exercise-tile-body">
        <b>{e.name}</b>
        {!small && <span style={{ ...muted, fontSize: 12 }}>{muscleLabel(e)}</span>}
      </span>
    </button>
  )
}

export default function ExercisePicker({ onPick, picked = [], limit = 24, muscle }: Props) {
  const [src, setSrc] = useState<Source>('all')
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(limit)
  const [page, setPage] = useState<Page | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const local = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const pool = muscle
      ? LIBRARY.filter((e) => (src === 'all' || src === e.kind) && e.primary.includes(muscle))
        .concat(LIBRARY.filter((e) => (src === 'all' || src === e.kind) && !e.primary.includes(muscle) && e.secondary.includes(muscle)))
      : src === 'all' && !words.length
        ? POPULAR.map((id) => LIBRARY.find((e) => e.id === id)!).filter(Boolean)
        : LIBRARY.filter((e) => src === 'all' || src === e.kind)
    if (!words.length) return pool
    return pool.filter((e) => {
      const text = `${e.name} ${e.category} ${e.primary.join(' ')} ${e.equipment.join(' ')}`.toLowerCase()
      return words.every((w) => text.includes(w))
    })
  }, [src, q, muscle])

  // Full library: search online, waiting for a pause in typing (requests are limited).
  useEffect(() => {
    if (src !== 'library') return
    const abort = new AbortController()
    const t = setTimeout(async () => {
      setBusy(true)
      setError('')
      try { setPage(await searchExercises({ name: q.trim(), bodyPart: muscle ? MUSCLE_PART[muscle] : '' }, abort.signal)) } catch (e) {
        if (!abort.signal.aborted) setError(e instanceof TypeError ? 'You seem to be offline. Basics and Yoga work without internet.' : e instanceof Error ? e.message : String(e))
      }
      if (!abort.signal.aborted) setBusy(false)
    }, 450)
    return () => { clearTimeout(t); abort.abort() }
  }, [src, q, muscle])

  async function more() {
    if (!page?.next) return
    setBusy(true)
    try { const p = await searchExercises({ name: q.trim(), bodyPart: muscle ? MUSCLE_PART[muscle] : '', after: page.next }); setPage({ ...p, items: [...page.items, ...p.items] }) }
    catch (e) { setError(e instanceof Error ? e.message : String(e)) }
    setBusy(false)
  }

  const items = src === 'library' ? page?.items ?? [] : local.slice(0, shown)
  return (
    <div>
      <input type="search" placeholder="Search: squat, yoga, abs, dumbbell…" aria-label="Search exercises" value={q}
        onChange={(e) => { setQ(e.target.value); setShown(limit) }} style={{ width: '100%', marginBottom: 10 }} />
      <div role="tablist" aria-label="Where to look" style={{ marginBottom: 12 }}>
        {SOURCES.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={src === s.id} onClick={() => { setSrc(s.id); setShown(limit) }}>{s.label}</button>
        ))}
      </div>
      {src === 'library' && <p style={{ ...muted, fontSize: 13 }} role="status">{busy ? 'Loading…' : page ? `${page.total.toLocaleString()} exercises` : ''}</p>}
      {error && <p className="tip" role="alert">{error}</p>}
      {!items.length && !busy && !error && <p style={muted}>Nothing matches. Try another word, or look in another tab.</p>}
      <div className="exercise-grid pick-grid">
        {items.map((e) => <Tile key={e.id} e={e} picked={picked.includes(e.id)} onClick={() => onPick(e)} />)}
      </div>
      <div style={{ ...row, justifyContent: 'center', marginTop: 12 }}>
        {src !== 'library' && local.length > shown && <button type="button" className="btn-soft" onClick={() => setShown(shown + limit)}>Show more ({local.length - shown})</button>}
        {src === 'library' && page?.next && <button type="button" className="btn-soft" onClick={more} disabled={busy}>{busy ? 'Loading…' : 'Show 25 more'}</button>}
      </div>
    </div>
  )
}
