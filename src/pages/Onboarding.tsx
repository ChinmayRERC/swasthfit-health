// Onboarding (synopsis 5.2): first-time profile setup; daily targets are calculated from it.
import { useNavigate } from 'react-router-dom'
import ProfileForm from '../components/ProfileForm'
import { set, useStore } from '../lib/store'

export default function Onboarding() {
  const navigate = useNavigate()
  const profile = useStore('profile')
  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <p className="eyebrow">WELCOME TO SWASTHFIT</p>
          <h1>Set up your profile</h1>
          <p>We use this to set your daily calorie, water, step and sleep targets. It stays on your device unless you sign in to sync.</p>
        </div>
      </header>
      <ProfileForm initial={profile} requireConsent={!profile} submitLabel={profile ? 'Save' : 'Start my journey'}
        onSave={(p) => { set('profile', p); navigate('/') }} />
    </div>
  )
}
