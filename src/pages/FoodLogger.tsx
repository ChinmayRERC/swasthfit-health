// Food logger (synopsis 5.6): manual entry by meal type, or photo -> AI estimate -> review -> save.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import SignIn from '../components/SignIn'
import { recognizeFood } from '../lib/ai'
import { newId, today, upsert, useStore } from '../lib/store'
import { useSession } from '../lib/supabase'
import type { Meal, MealType } from '../types'

const TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']
const defaultType = (): MealType => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 19 ? 'snack' : 'dinner' }
const nowTime = () => new Date().toTimeString().slice(0, 5)

type Draft = { name: string; servingSize: string; calories: string; proteinG: string; carbsG: string; fatG: string; fiberG: string }
const EMPTY: Draft = { name: '', servingSize: '', calories: '', proteinG: '', carbsG: '', fatG: '', fiberG: '' }

/** Shrink a photo to at most 1024 px JPEG before upload (faster, cheaper, under the 6 MB limit). */
function toJpeg(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, 1024 / Math.max(img.width, img.height))
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * scale), height: Math.round(img.height * scale) })
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(img.src)
      resolve(c.toDataURL('image/jpeg', 0.8))
    }
    img.onerror = () => reject(new Error('Could not read that image'))
    img.src = URL.createObjectURL(file)
  })
}

export default function FoodLogger() {
  const session = useSession()
  const meals = useStore('meals')
  const profile = useStore('profile')
  const [mode, setMode] = useState<'photo' | 'manual'>('photo')
  const [type, setType] = useState<MealType>(defaultType())
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [photo, setPhoto] = useState('')
  const [ai, setAi] = useState<{ confidence: number; notes: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  async function analyse() {
    setBusy(true)
    setError('')
    try {
      const r = await recognizeFood(photo)
      setDraft({ name: r.name, servingSize: r.servingSize, calories: String(r.calories), proteinG: String(r.proteinG),
        carbsG: String(r.carbsG), fatG: String(r.fatG), fiberG: String(r.fiberG) })
      setAi({ confidence: r.confidence, notes: r.notes })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  function save(e: React.FormEvent) {
    e.preventDefault()
    const n = (v: string) => Math.max(0, Math.round(Number(v) || 0))
    const meal: Meal = {
      id: newId(), date: today(), time: nowTime(), type, name: draft.name.trim(), servingSize: draft.servingSize.trim(),
      calories: n(draft.calories), proteinG: n(draft.proteinG), carbsG: n(draft.carbsG), fatG: n(draft.fatG), fiberG: n(draft.fiberG),
      source: ai ? 'photo' : 'manual', confidence: ai?.confidence,
    }
    upsert('meals', meal)
    setMsg(`Saved ${meal.name} (${meal.calories} kcal) to ${type}.`)
    setDraft(EMPTY)
    setPhoto('')
    setAi(null)
  }

  const goal = profile?.targets.calories ?? 2000
  const todays = meals.filter((m) => m.date === today())
  const sum = (k: 'calories' | 'proteinG' | 'carbsG' | 'fatG') => todays.reduce((t, m) => t + m[k], 0)
  const input = (k: keyof Draft, label: string, numeric = true) => (
    <label>{label}
      <input value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} required={k === 'name' || k === 'calories'}
        type={numeric ? 'number' : 'text'} min={0} inputMode={numeric ? 'decimal' : undefined} />
    </label>
  )
  const showForm = mode === 'manual' || ai

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <p className="eyebrow">NUTRITION</p>
          <h1>Log food</h1>
          <p>Snap a photo or type it in. Tuned for Indian and global dishes.</p>
        </div>
      </header>

      <section className="activity-card" style={{ marginTop: 0 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <div role="group" aria-label="Meal" style={{ display: 'flex', gap: 8, flex: '1 1 100%' }}>
            {TYPES.map((t) => <button type="button" key={t} aria-pressed={type === t} onClick={() => setType(t)} style={{ flex: 1, borderRadius: 22, padding: 0 }}>{t[0].toUpperCase() + t.slice(1)}</button>)}
          </div>
                    <div role="tablist" aria-label="How to log" style={{ flex: '1 1 260px', margin: 0 }}>
            <button role="tab" aria-selected={mode === 'photo'} onClick={() => { setMode('photo'); setAi(null) }}><Icon name="camera" size={18} />Photo</button>
            <button role="tab" aria-selected={mode === 'manual'} onClick={() => { setMode('manual'); setAi(null) }}><Icon name="edit" size={18} />Type it in</button>
          </div>
        </div>

        {mode === 'photo' && !session && (
          <div style={{ marginTop: 12 }}>
            <p>Photo recognition uses AI, so it needs you to sign in. You can also log manually without an account.</p>
            <SignIn />
          </div>
        )}
        {mode === 'photo' && session && !ai && (
          <div style={{ marginTop: 12 }}>
            <label style={{ display: 'grid', placeItems: 'center', gap: 8, minHeight: photo ? 64 : 180, marginBottom: 12, padding: 16, borderRadius: 20, border: '2px dashed var(--field)', background: 'var(--ground)', textAlign: 'center', cursor: 'pointer' }}>
              <span className="icon-tile" style={{ width: 48, height: 48, borderRadius: 16, background: 'var(--green-tint)', color: 'var(--green)' }}><Icon name="camera" size={24} /></span>
              {photo ? 'Retake or choose another photo' : 'Take or choose a photo of your meal'}
              <input style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} type="file" accept="image/*" capture="environment"
                onChange={async (e) => { const f = e.target.files?.[0]; setError(''); if (f) setPhoto(await toJpeg(f).catch((x) => { setError(x.message); return '' })) }} />
            </label>
            {photo && (
              <>
                <img src={photo} alt="Your meal" style={{ maxWidth: '100%', maxHeight: 280, borderRadius: 20, display: 'block', marginBottom: 12, width: '100%', objectFit: 'cover' }} />
                <button className="btn-primary" style={{ minHeight: 52, width: '100%' }} onClick={analyse} disabled={busy}>{busy ? 'Analysing… (5–15 s)' : <><Icon name="spark" size={18} />Estimate nutrition</>}</button>
              </>
            )}
            <p style={{ fontSize: 13, color: '#829087' }}>The photo is sent to NVIDIA's AI (or Google's Gemini if NVIDIA is busy) only to estimate nutrition; we do not store it.</p>
          </div>
        )}

        {showForm && (
          <form onSubmit={save} style={{ marginTop: 12 }}>
            {ai && (
              <p className="tip">
                AI estimate ({Math.round(ai.confidence * 100)}% confident). {ai.notes} <b>Check and correct the values before saving.</b>
              </p>
            )}
            <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
              {input('name', 'Food name', false)}
              {input('servingSize', 'Serving (e.g. 2 idli)', false)}
              {input('calories', 'Calories (kcal)')}
              {input('proteinG', 'Protein (g)')}
              {input('carbsG', 'Carbs (g)')}
              {input('fatG', 'Fat (g)')}
              {input('fiberG', 'Fibre (g)')}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button style={{ flex: 1, minHeight: 52 }}>Save to {type}</button>
              {ai && <button type="button" onClick={() => { setAi(null); setDraft(EMPTY) }}>Discard</button>}
            </div>
          </form>
        )}
        {error && <p role="alert" style={{ color: '#dc2626' }}>{error}</p>}
        {msg && <p role="status">{msg}</p>}
      </section>

      <section className="activity-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 17 }}>Today so far</h2>
          <span className="muted"><b style={{ color: 'var(--ink)', fontSize: 16 }}>{sum('calories').toLocaleString('en-IN')}</b> of {goal.toLocaleString('en-IN')} kcal</span>
        </div>
        <div className="bar" style={{ height: 8, margin: '10px 0' }}><span style={{ width: `${Math.min(100, (sum('calories') / goal) * 100)}%`, background: '#E89A2B' }} /></div>
        <p style={{ margin: '0 0 6px' }}>Protein {sum('proteinG')} g · Carbs {sum('carbsG')} g · Fat {sum('fatG')} g</p>
        {todays.map((m) => (
          <div key={m.id} className="list-row">
            <div style={{ flex: 1, minWidth: 0 }}><p style={{ fontWeight: 600, color: 'var(--ink)', fontSize: 15 }}>{m.name}</p><p style={{ fontSize: 13 }}>{m.type[0].toUpperCase() + m.type.slice(1)}{m.servingSize ? ` · ${m.servingSize}` : ''}</p></div>
            {m.source === 'photo' && <span className="chip">AI photo</span>}
            <b style={{ minWidth: 64, textAlign: 'right' }}>{m.calories} <small className="muted">kcal</small></b>
          </div>
        ))}
        <Link to="/meals">See all meals</Link>
        <p className="muted" style={{ fontSize: 12 }}>Estimates only; recipes vary. This app cannot detect allergens.</p>
      </section>
    </div>
  )
}
