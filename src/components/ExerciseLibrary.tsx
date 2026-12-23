// The full ExerciseDB library: search, filter by body part and equipment, 25 more at a time.
import { useEffect, useState } from 'react'
import type { Exercise, Muscle } from '../types'
import { BODY_PARTS, EQUIPMENT, searchExercises, type Page } from '../lib/exercisedb'
import { LIBRARY, MUSCLES } from '../lib/library'
import ExerciseGif from './ExerciseGif'
import { Tile } from './ExercisePicker'
import MuscleMap from './MuscleMap'
import { muted, row } from './ui'

const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const mainMuscles = (e: Exercise) => e.primary.map((m) => MUSCLES.find((x) => x.id === m)?.label).join(', ') || label(e.category)

// Kept while the app is open, so going back from an exercise returns to the same results.
let last = { name: '', bodyPart: '', equipment: '' }
let lastPage: Page | null = null
let lastMuscle: Muscle | undefined

/** ExerciseDB groups exercises by body part, not muscle. */
const PART: Record<Muscle, string> = {
  neck: 'neck', traps: 'back', shoulders: 'shoulders', chest: 'chest', biceps: 'upper arms', triceps: 'upper arms', forearms: 'lower arms',
  'upper-back': 'back', 'lower-back': 'back', abs: 'waist', obliques: 'waist', 'hip-flexors': 'waist', glutes: 'upper legs',
  abductors: 'upper legs', adductors: 'upper legs', quadriceps: 'upper legs', hamstrings: 'upper legs', calves: 'lower legs',
}

export default function ExerciseLibrary({ onOpen }: { onOpen: (id: string) => void }) {
  const [f, setF] = useState(last)
  const [page, setPage] = useState<Page | null>(lastPage)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [muscle, setMuscle] = useState(lastMuscle)
  const ours = muscle ? LIBRARY.filter((e) => e.primary.includes(muscle)) : []
  const pickMuscle = (m?: Muscle) => { lastMuscle = m; setMuscle(m); setF({ ...f, bodyPart: m ? PART[m] : '' }) }

  useEffect(() => {
    if (lastPage && f === last) return // coming back: results are already here
    const abort = new AbortController()
    const t = setTimeout(async () => {
      setBusy(true)
      setError('')
      try {
        const p = await searchExercises({ ...f, name: f.name.trim() }, abort.signal)
        last = f
        lastPage = p
        setPage(p)
      } catch (e) {
        if (!abort.signal.aborted) setError(message(e))
      }
      if (!abort.signal.aborted) setBusy(false)
    }, f.name === last.name ? 0 : 500) // wait for a pause in typing: requests are limited
    return () => { clearTimeout(t); abort.abort() }
  }, [f, retry])

  async function more() {
    if (!page?.next) return
    const current = page
    setBusy(true)
    setError('')
    try {
      const p = await searchExercises({ ...last, name: last.name.trim(), after: current.next })
      if (lastPage !== current) return // the search changed meanwhile
      lastPage = { ...p, items: [...current.items, ...p.items] }
      setPage(lastPage)
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="lib-hero">
        <div className="lib-hero-text">
          <p className="eyebrow" style={{ margin: 0 }}>The movement library</p>
          <h2>Find a movement <span>that fits your day.</span></h2>
          <p className="muted" style={{ margin: 0 }}>1,500 exercises with animations, 128 animated yoga poses, and a camera coach for every one of them. Search, or tap a muscle.</p>
          <input type="search" placeholder="Search exercise or muscle" aria-label="Search" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <div className="lib-stats"><span><b>{page?.total?.toLocaleString() ?? '1,500'}</b> matching</span><span><b>{LIBRARY.filter((e) => e.kind === 'yoga').length}</b> yoga poses</span><span><b>All</b> camera-coached</span></div>
        </div>
        <MuscleMap selected={muscle} onPick={pickMuscle} />
      </div>
      {muscle && ours.length > 0 && (
        <section style={{ marginBottom: 16 }}>
          <div className="section-title"><h3>Basics and yoga for your {MUSCLES.find((m) => m.id === muscle)?.label.toLowerCase()}</h3><button type="button" className="btn-link" onClick={() => pickMuscle(undefined)}>Clear</button></div>
          <div className="exercise-grid pick-grid">{ours.slice(0, 12).map((e) => <Tile key={e.id} e={e} onClick={() => onOpen(e.id)} />)}</div>
          <h3 style={{ marginTop: 18 }}>From the full library</h3>
        </section>
      )}
      <div style={{ ...row, marginBottom: 12 }}>
        <select value={f.bodyPart} onChange={(e) => { lastMuscle = undefined; setMuscle(undefined); setF({ ...f, bodyPart: e.target.value }) }} aria-label="Body part" style={{ flex: '1 1 130px', minWidth: 0 }}>
          <option value="">Any body part</option>
          {BODY_PARTS.map((b) => <option key={b} value={b}>{label(b)}</option>)}
        </select>
        <select value={f.equipment} onChange={(e) => setF({ ...f, equipment: e.target.value })} aria-label="Equipment" style={{ flex: '1 1 130px', minWidth: 0 }}>
          <option value="">Any equipment</option>
          {EQUIPMENT.map((x) => <option key={x} value={x}>{x === 'bodyweight' ? 'No equipment' : label(x)}</option>)}
        </select>
      </div>
      <p style={muted} role="status">
        {page ? (page.total ? `Showing ${page.items.length} of ${page.total.toLocaleString()} exercises` : 'No exercises match. Try another word or filter.') : busy ? 'Loading exercises…' : ''}
      </p>
      {page && (
        <div className="exercise-grid" aria-busy={busy}>
          {page.items.map((e) => (
            <button type="button" key={e.id} className="exercise-tile" onClick={() => onOpen(e.id)}>
              <ExerciseGif url={e.gifUrl} name={e.name} />
              <span className="exercise-tile-body">
                <b>{e.name}</b>
                <span style={{ ...muted, fontSize: 13 }}>{mainMuscles(e)}</span>
                <span><span className="chip">{e.equipment.map((x) => (x === 'none' ? 'No equipment' : label(x))).join(', ')}</span></span>
              </span>
            </button>
          ))}
        </div>
      )}
      {error && <p className="tip" role="alert">{error} The Basics tab works without it. <button type="button" onClick={() => (page?.next && f === last ? void more() : setRetry(retry + 1))}>Try again</button></p>}
      {page?.next && !error && (
        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <button type="button" className="btn-soft" onClick={more} disabled={busy}>{busy ? 'Loading…' : 'Show 25 more'}</button>
        </div>
      )}
      <p style={{ ...muted, fontSize: 12, textAlign: 'center' }}>Exercises and animations: <a href="https://ascendapi.com" target="_blank" rel="noreferrer">ExerciseDB by AscendAPI</a></p>
    </div>
  )
}

const message = (e: unknown) => (e instanceof TypeError ? 'You seem to be offline, so the exercise library could not load.' : e instanceof Error ? e.message : String(e))
