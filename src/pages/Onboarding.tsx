// Onboarding (synopsis 5.2): step 1 sign in or create an account (user ID + password, Google, GitHub), or skip;
// step 2 your details, which set the daily targets, or skip and fill them in later.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ProfileForm from '../components/ProfileForm'
import SignIn from '../components/SignIn'
import { placeholderProfile } from '../lib/profile'
import { set, useStore } from '../lib/store'
import { useSession } from '../lib/supabase'

export default function Onboarding() {
  const navigate = useNavigate()
  const profile = useStore('profile')
  const session = useSession()
  const editing = useRef(!!profile && !profile.incomplete).current
  const [step, setStep] = useState<'account' | 'details'>(profile ? 'details' : 'account')

  // After signing in: details synced from another device take you straight in; otherwise ask for them.
  useEffect(() => {
    if (!session || editing) return
    if (profile && !profile.incomplete) navigate('/', { replace: true })
    else setStep('details')
  }, [session, profile, editing, navigate])

  if (step === 'account')
    return (
      <div className="page-container">
        <header className="page-header">
          <div>
            <p className="eyebrow">WELCOME TO SWASTHFIT · STEP 1 OF 2</p>
            <h1>Sign in or create an account</h1>
            <p>An account keeps your meals, workouts and progress safe and in sync on all your devices. You can also skip this and use SwasthFit on this device only.</p>
          </div>
        </header>
        <section className="activity-card" style={{ marginTop: 0, maxWidth: 520 }}>
          <SignIn onSkip={() => setStep('details')} />
        </section>
      </div>
    )

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <p className="eyebrow">{editing ? 'YOUR PROFILE' : profile?.incomplete ? 'ADD YOUR DETAILS' : 'WELCOME TO SWASTHFIT · STEP 2 OF 2'}</p>
          <h1>{editing ? 'Edit your details' : 'Tell us about you'}</h1>
          <p>We use this to set your daily calorie, water, step and sleep targets. {session ? 'It syncs to your account.' : 'It stays on your device unless you sign in to sync.'}</p>
        </div>
      </header>
      <ProfileForm initial={profile} requireConsent={!profile} submitLabel={editing || profile ? 'Save' : 'Start my journey'}
        onSave={(p) => { set('profile', p); navigate('/') }}
        onSkip={profile ? undefined : () => { set('profile', placeholderProfile()); navigate('/') }} />
    </div>
  )
}
