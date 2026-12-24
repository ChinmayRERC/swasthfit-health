// Profile form used by onboarding and the Profile page (synopsis 5.2: goals, level, equipment, units).
import { useState } from 'react'
import type { Goal, Level, Profile } from '../types'
import { CM_PER_IN, KG_PER_LB, targetsFor } from '../lib/profile'

const EQUIPMENT = ['dumbbells', 'resistance band', 'yoga mat', 'chair', 'stairs']
const GOALS: [Goal, string][] = [['lose', 'Lose weight'], ['maintain', 'Stay healthy'], ['strength', 'Get stronger'], ['gain', 'Gain muscle']]
const LEVELS: [Level, string][] = [['beginner', 'Beginner (little or no exercise)'], ['intermediate', 'Intermediate (exercise 2–4 days a week)'], ['advanced', 'Advanced (exercise 5+ days a week)']]

interface Props { initial?: Profile | null; submitLabel: string; requireConsent?: boolean; onSave: (p: Profile) => void; onSkip?: () => void }

export default function ProfileForm({ initial: given, submitLabel, requireConsent, onSave, onSkip }: Props) {
  // Skipped details hold placeholder values: show empty fields so people fill in their own.
  const initial = given?.incomplete ? null : given
  const [units, setUnits] = useState<Profile['units']>(initial?.units ?? 'metric')
  const imp = units === 'imperial'
  const [name, setName] = useState(initial?.name ?? '')
  const [age, setAge] = useState(String(initial?.age ?? ''))
  const [gender, setGender] = useState<Profile['gender']>(initial?.gender ?? 'female')
  const [height, setHeight] = useState(initial ? String(imp ? Math.round(initial.heightCm / CM_PER_IN) : initial.heightCm) : '')
  const [weight, setWeight] = useState(initial ? String(imp ? Math.round(initial.weightKg / KG_PER_LB) : initial.weightKg) : '')
  const [goal, setGoal] = useState<Goal>(initial?.goal ?? 'maintain')
  const [level, setLevel] = useState<Level>(initial?.level ?? 'beginner')
  const [equipment, setEquipment] = useState<string[]>(initial?.equipment ?? [])
  const [consent, setConsent] = useState(!requireConsent)
  const [error, setError] = useState('')

  function switchUnits(u: Profile['units']) {
    if (u === units) return
    const h = Number(height), w = Number(weight)
    if (h) setHeight(String(Math.round(u === 'imperial' ? h / CM_PER_IN : h * CM_PER_IN)))
    if (w) setWeight(String(Math.round((u === 'imperial' ? w / KG_PER_LB : w * KG_PER_LB) * 10) / 10))
    setUnits(u)
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const a = Number(age), heightCm = Math.round(Number(height) * (imp ? CM_PER_IN : 1)), weightKg = Math.round(Number(weight) * (imp ? KG_PER_LB : 1) * 10) / 10
    if (!name.trim()) return setError('Please enter your name.')
    if (!(a >= 13 && a <= 100)) return setError('Age must be between 13 and 100.')
    if (!(heightCm >= 100 && heightCm <= 250)) return setError(`Height must be between ${imp ? '40 and 98 in' : '100 and 250 cm'}.`)
    if (!(weightKg >= 25 && weightKg <= 300)) return setError(`Weight must be between ${imp ? '55 and 660 lb' : '25 and 300 kg'}.`)
    const base = { name: name.trim(), age: a, gender, heightCm, weightKg, goal, level, equipment, units }
    onSave({ ...base, targets: targetsFor(base) })
  }

  const field = { display: 'grid', gap: 4, marginBottom: 12 } as const
  return (
    <form onSubmit={submit} className="activity-card" style={{ marginTop: 0, maxWidth: 640 }}>
      <div style={field} role="radiogroup" aria-label="Units">
        <span>Units</span>
        <div style={{ display: 'flex', gap: 16 }}>
          <label><input type="radio" checked={!imp} onChange={() => switchUnits('metric')} /> Metric (cm, kg)</label>
          <label><input type="radio" checked={imp} onChange={() => switchUnits('imperial')} /> Imperial (in, lb)</label>
        </div>
      </div>
      <label style={field}>Name <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" required /></label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
        <label style={field}>Age <input type="number" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} required /></label>
        <label style={field}>Gender
          <select value={gender} onChange={(e) => setGender(e.target.value as Profile['gender'])}>
            <option value="female">Female</option><option value="male">Male</option><option value="other">Other</option>
          </select>
        </label>
        <label style={field}>Height ({imp ? 'in' : 'cm'}) <input type="number" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} required /></label>
        <label style={field}>Weight ({imp ? 'lb' : 'kg'}) <input type="number" inputMode="decimal" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} required /></label>
      </div>
      <label style={field}>Goal
        <select value={goal} onChange={(e) => setGoal(e.target.value as Goal)}>{GOALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </label>
      <label style={field}>Experience
        <select value={level} onChange={(e) => setLevel(e.target.value as Level)}>{LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </label>
      <fieldset style={{ ...field, border: 0, padding: 0 }}>
        <legend style={{ marginBottom: 4 }}>Equipment you have</legend>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {EQUIPMENT.map((eq) => (
            <label key={eq}>
              <input type="checkbox" checked={equipment.includes(eq)}
                onChange={() => setEquipment(equipment.includes(eq) ? equipment.filter((x) => x !== eq) : [...equipment, eq])} /> {eq}
            </label>
          ))}
        </div>
      </fieldset>
      {requireConsent && (
        <label style={{ ...field, display: 'block' }}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> I have read the{' '}
          <a href="/disclaimer" target="_blank">medical disclaimer</a> and <a href="/privacy" target="_blank">privacy policy</a>.
          SwasthFit gives general fitness guidance, not medical advice. Under 18? Use it with a parent or guardian's permission.
        </label>
      )}
      {error && <p role="alert" style={{ color: '#dc2626' }}>{error}</p>}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button disabled={!consent} style={{ padding: '10px 18px' }}>{submitLabel}</button>
        {onSkip && <button type="button" disabled={!consent} onClick={onSkip} title={consent ? undefined : 'Tick the box above first'}>Skip, fill in later</button>}
      </div>
      {onSkip && <p className="muted" style={{ margin: '8px 0 0', fontSize: 13 }}>If you skip, we use general targets (about 2,000 kcal, 2.6 L water, 8,000 steps) until you add your details.</p>}
    </form>
  )
}
