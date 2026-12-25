// Profile and settings (synopsis 5.2, 5.12): edit profile and units, sign-in and sync, export or delete data, legal pages.
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import ProfileForm from '../components/ProfileForm'
import SignIn from '../components/SignIn'
import { showWeight } from '../lib/profile'
import { clearAll, get, importData, set, useStore } from '../lib/store'
import { supabase, useSession } from '../lib/supabase'
import { signOut } from '../lib/sync'

const TABLES = ['meals', 'workouts', 'sessions', 'daily_logs', 'profiles'] as const

export default function Profile() {
  const profile = useStore('profile')!
  const session = useSession()
  const [editing, setEditing] = useState(false)
  const [msg, setMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  async function importFile(file: File) {
    if (file.size > 20_000_000) return setMsg('That file is too big to be a SwasthFit export.')
    try {
      const text = await file.text()
      const hasProfile = /"profile"\s*:\s*\{/.test(text)
      const replace = hasProfile && confirm('The file has a profile too. Replace your current profile with it? (Cancel keeps your current profile; meals, workouts and logs are imported either way.)')
      const r = importData(text, replace)
      setMsg(`Imported ${r.meals} meals, ${r.sessions} workout sessions, ${r.workouts} routines and ${r.logs} days of logs${r.profile ? ', and your profile' : ''}. Records already here with the same id were replaced by the file's copy.`)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not import that file.')
    }
  }

  function exportData() {
    const data = Object.fromEntries((['profile', 'meals', 'workouts', 'sessions', 'logs'] as const).map((k) => [k, get(k)]))
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `swasthfit-data-${new Date().toISOString().slice(0, 10)}.json` })
    a.click()
    URL.revokeObjectURL(url)
  }

  async function clearDevice() {
    if (!confirm('Remove all SwasthFit data from this device? This cannot be undone. Your cloud copy (if signed in) is kept.')) return
    await signOut() // upload pending changes, then sign out so the empty device has no account attached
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
  const goals = { lose: 'Lose weight', gain: 'Gain weight', strength: 'Build strength', maintain: 'Stay healthy' }
  const row = (icon: string, label: string, sub: string | null, to: string | null, onClick?: () => void, danger = false) => {
    const inner = <>
      <span className="icon-tile" style={{ width: 36, height: 36, borderRadius: 12, background: danger ? '#FBE7E5' : 'var(--ground)' }}><Icon name={icon} size={18} /></span>
      <span style={{ flex: 1, display: 'flex', flexDirection: 'column', textAlign: 'left' }}><span style={{ fontSize: 15, fontWeight: 600 }}>{label}</span>{sub && <span className="muted" style={{ fontSize: 12, fontWeight: 400 }}>{sub}</span>}</span>
      <Icon name="chev" size={18} />
    </>
    const style = { display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '6px 0', width: '100%', border: 0, borderTop: '1px solid #EEF1EB', borderRadius: 0, background: 'none', textDecoration: 'none', color: danger ? 'var(--danger)' : 'var(--ink)', justifyContent: 'flex-start' } as const
    return to ? <Link key={label} to={to} style={style}>{inner}</Link> : <button key={label} type="button" style={style} onClick={onClick}>{inner}</button>
  }
  const target = (icon: string, tint: string, color: string, label: string, value: string) => (
    <div key={label} style={{ padding: 12, borderRadius: 14, background: 'var(--ground)', display: 'grid', gap: 6 }}>
      <span className="icon-tile" style={{ width: 28, height: 28, borderRadius: 9, background: tint, color }}><Icon name={icon} size={16} /></span>
      <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>{label}</span>
      <b style={{ fontSize: 17 }}>{value}</b>
    </div>
  )

  return (
    <div className="page-container" style={{ maxWidth: 720 }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
        <span style={{ width: 64, height: 64, flex: 'none', borderRadius: 32, background: 'var(--green-soft)', color: 'var(--green)', fontSize: 26, fontWeight: 800, display: 'grid', placeItems: 'center' }}>{profile.name.charAt(0).toUpperCase()}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 24 }}>{profile.name}</h1>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>{profile.age} · {profile.heightCm} cm · {showWeight(profile.weightKg, profile.units)} · {goals[profile.goal]}</p>
        </div>
        <button type="button" aria-label="Edit profile" onClick={() => setEditing(true)} style={{ width: 44, padding: 0, borderRadius: 22 }}><Icon name="edit" size={18} /></button>
      </header>

      <section className="card" style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap' }}><h2 style={{ margin: 0, fontSize: 16 }}>Daily targets</h2><span className="muted" style={{ fontSize: 12 }}>From your body and goal (Mifflin-St Jeor)</span></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
          {target('bolt', '#FCEBD7', '#A04E07', 'Calories', `${t.calories.toLocaleString('en-IN')} kcal`)}
          {target('drop', '#E3EEFB', '#2268B8', 'Water', `${t.waterMl / 1000} L`)}
          {target('feet', '#E2F3E8', '#1F8A4C', 'Steps', t.steps.toLocaleString('en-IN'))}
          {target('moon', '#ECE9FA', '#5B4BC4', 'Sleep', `${t.sleepHours} h`)}
        </div>
      </section>

      <section className="card" style={{ marginTop: 12, display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="icon-tile" style={{ width: 40, height: 40, borderRadius: 14, background: 'var(--green-tint)', color: 'var(--green)' }}><Icon name="cloud" size={20} /></span>
          <div><h2 style={{ margin: 0, fontSize: 16 }}>Sync across devices</h2><p className="muted" style={{ margin: 0, fontSize: 13 }}>Optional. Needed for food photos, the AI coach and AI form check. Your data stays on this device until you sign in.</p></div>
        </div>
        <SignIn />
      </section>

      <section className="card" style={{ marginTop: 12, paddingTop: 6, paddingBottom: 6 }}>
        <h2 style={{ margin: '10px 0 4px', fontSize: 16 }}>Your data</h2>
        {row('download', 'Export my data', 'Download everything as JSON', null, exportData)}
        {row('cloud', 'Import data', 'Add a SwasthFit export file to this device', null, () => fileRef.current?.click())}
        <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Choose a SwasthFit export file"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importFile(f) }} />
        {row('list', 'Meal history', 'Every meal you logged', '/meals')}
        {row('shield', 'Privacy policy', null, '/privacy')}
        {row('doc', 'Medical disclaimer', null, '/disclaimer')}
        {row('trash', 'Clear this device', 'Your cloud copy, if any, is kept', null, clearDevice, true)}
        {session && row('trash', 'Delete my cloud data', 'Removes synced copies, keeps this device', null, deleteCloud, true)}
        {msg && <p role="status">{msg}</p>}
      </section>

      <p className="muted" style={{ fontSize: 12, margin: '16px 4px' }}>SwasthFit gives general fitness guidance, not medical advice. VTU Mini Project (BCS586) · Dept. of CSE, VTU Center for UG &amp; PG Studies, Mysuru.</p>
    </div>
  )
}
