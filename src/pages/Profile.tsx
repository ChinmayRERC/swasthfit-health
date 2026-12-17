// Profile and settings (synopsis 5.2, 5.12): edit profile and units, sign-in and sync, export or delete data, legal pages.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ProfileForm from '../components/ProfileForm'
import SignIn from '../components/SignIn'
import { showWeight } from '../lib/profile'
import { clearAll, get, set, useStore } from '../lib/store'
import { supabase, useSession } from '../lib/supabase'

const TABLES = ['meals', 'workouts', 'sessions', 'daily_logs', 'profiles'] as const

export default function Profile() {
  const profile = useStore('profile')!
  const session = useSession()
  const [editing, setEditing] = useState(false)
  const [msg, setMsg] = useState('')

  function exportData() {
    const data = Object.fromEntries((['profile', 'meals', 'workouts', 'sessions', 'logs'] as const).map((k) => [k, get(k)]))
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `swasthfit-data-${new Date().toISOString().slice(0, 10)}.json` })
    a.click()
    URL.revokeObjectURL(url)
  }

  async function clearDevice() {
    if (!confirm('Remove all SwasthFit data from this device? This cannot be undone. Your cloud copy (if signed in) is kept.')) return
    await supabase?.auth.signOut() // sign out first so the empty device does not overwrite the cloud copy
    clearAll()
  }

  async function deleteCloud() {
    if (!supabase || !session) return
    if (!confirm('Delete all your SwasthFit data from the cloud and sign out? Data on this device is kept.')) return
    for (const t of TABLES) {
      const { error } = await supabase.from(t).delete().eq('user_id', session.user.id)
      if (error) return setMsg(`Could not delete ${t}: ${error.message}`)
    }
    await supabase.auth.signOut() // otherwise the next local change would upload everything again
    setMsg('Your cloud data was deleted and you were signed out.')
  }

  if (editing)
    return (
      <div className="page-container">
        <header className="page-header"><div><p className="eyebrow">PROFILE</p><h1>Edit profile</h1></div></header>
        <ProfileForm initial={profile} submitLabel="Save changes" onSave={(p) => { set('profile', p); setEditing(false) }} />
        <button onClick={() => setEditing(false)} style={{ marginTop: 12 }}>Cancel</button>
      </div>
    )

  const t = profile.targets
  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <p className="eyebrow">PROFILE & SETTINGS</p>
          <h1>{profile.name}</h1>
          <p>{profile.age} yrs · {profile.gender} · {profile.heightCm} cm · {showWeight(profile.weightKg, profile.units)} · goal: {profile.goal} · {profile.level}</p>
        </div>
        <button onClick={() => setEditing(true)}>Edit profile</button>
      </header>

      <section className="dashboard-grid">
        <article className="stat-card"><span>🔥 Calorie target</span><h2>{t.calories.toLocaleString('en-IN')} kcal</h2><p>Mifflin-St Jeor estimate for your goal</p></article>
        <article className="stat-card"><span>💧 Water target</span><h2>{t.waterMl / 1000} L</h2><p>From drinks, per day</p></article>
        <article className="stat-card"><span>👟 Step target</span><h2>{t.steps.toLocaleString('en-IN')}</h2><p>Per day</p></article>
      </section>

      <section className="activity-card">
        <h2>Account and cloud sync</h2>
        <p>Optional. Sign in to back up your data and use AI features (food photo, AI coach, AI form check).</p>
        <SignIn />
        {session && <button onClick={deleteCloud}>Delete my cloud data</button>}
      </section>

      <section className="activity-card">
        <h2>Your data</h2>
        <p>Everything is stored on this device first. You own it.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={exportData}>Export my data (JSON)</button>
          <button onClick={clearDevice}>Clear this device</button>
        </div>
        {msg && <p role="status">{msg}</p>}
      </section>

      <section className="activity-card">
        <h2>More</h2>
        <p style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <Link to="/vision-coach">AI Vision Coach</Link><Link to="/coach">AI Coach chat</Link><Link to="/yoga">Yoga</Link>
          <Link to="/routines">Routines</Link><Link to="/meals">Meal history</Link>
          <Link to="/privacy">Privacy policy</Link><Link to="/disclaimer">Medical disclaimer</Link>
        </p>
        <p>SwasthFit · VTU Mini Project (BCS586) · Dept. of CSE, VTU Center for UG & PG Studies, Mysuru</p>
      </section>
    </div>
  )
}
