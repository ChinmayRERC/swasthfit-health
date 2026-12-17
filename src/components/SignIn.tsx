// Sign-in for cloud sync (synopsis 5.2): email magic link, Google or GitHub. The app works fully without it.
import { useState } from 'react'
import { supabase, useSession } from '../lib/supabase'

export default function SignIn() {
  const session = useSession()
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState('')
  if (!supabase) return <p>Cloud sync is not configured.</p>
  const auth = supabase.auth
  const redirectTo = window.location.origin

  if (session)
    return (
      <p>
        Signed in as <b>{session.user.email}</b>. Your data syncs to the cloud.{' '}
        <button type="button" onClick={() => auth.signOut()}>Sign out</button>
      </p>
    )

  async function magicLink(e: React.FormEvent) {
    e.preventDefault()
    const { error } = await auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })
    setMsg(error ? error.message : `Check ${email} for a sign-in link.`)
  }
  async function oauth(provider: 'google' | 'github') {
    const { error } = await auth.signInWithOAuth({ provider, options: { redirectTo } })
    if (error) setMsg(error.message)
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <button type="button" style={{ minHeight: 48 }} onClick={() => oauth('google')}>Continue with Google</button>
      <button type="button" style={{ minHeight: 48 }} onClick={() => oauth('github')}>Continue with GitHub</button>
      <form onSubmit={magicLink} style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <label style={{ flex: '1 1 200px' }}>Or get a sign-in link by email
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <button style={{ minHeight: 48 }}>Send link</button>
      </form>
      {msg && <p role="status">{msg}</p>}
    </div>
  )
}
