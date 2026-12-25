// Sign-in for cloud sync (synopsis 5.2): user ID (or email) and password, Google, GitHub, or an emailed link.
// The app works fully without it; onSkip shows a "Skip for now" button (used on the welcome screen).
import { useState } from 'react'
import { supabase, useSession } from '../lib/supabase'
import { signOut } from '../lib/sync'
import SyncStatus from './SyncStatus'
import { authEmail, checkId, checkPassword, displayId, friendlyError, isEmail, MIN_PASSWORD } from '../lib/account'

type Mode = 'signin' | 'signup'

/** The message the userid-signup function sent back, or a plain one if it couldn't be reached. */
async function functionError(error: Error & { context?: unknown }): Promise<string> {
  const res = error.context
  if (res instanceof Response) {
    const body = await res.json().catch(() => null)
    if (typeof body?.error === 'string') return body.error
  }
  return friendlyError(error.message, 'signup', false)
}

export default function SignIn({ onSkip }: { onSkip?: () => void }) {
  const session = useSession()
  const [mode, setMode] = useState<Mode>('signin')
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)
  if (!supabase) return <p>Cloud sync is not configured.</p>
  const auth = supabase.auth
  const redirectTo = window.location.origin
  const email = isEmail(id)

  if (session)
    return (
      <p style={{ margin: 0 }}>
        Signed in as <b>{displayId(session.user.email)}</b>. <SyncStatus />{' '}
        <button type="button" onClick={() => void signOut()}>Sign out</button>
      </p>
    )

  function pick(m: Mode) { setMode(m); setMsg(null); setPw2('') }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const bad = checkId(id) || (mode === 'signup' ? checkPassword(pw, pw2) : pw ? '' : 'Enter your password.')
    if (bad) return setMsg({ text: bad, bad: true })
    setBusy(true); setMsg(null)
    try {
      if (mode === 'signin') {
        const { error } = await auth.signInWithPassword({ email: authEmail(id), password: pw })
        if (error) setMsg({ text: friendlyError(error.message, mode, email), bad: true })
      } else if (!email) {
        // A user ID has no mailbox to confirm, so the server creates the account already confirmed.
        const { error } = await supabase!.functions.invoke('userid-signup', { body: { id: id.trim().toLowerCase(), password: pw } })
        if (error) setMsg({ text: await functionError(error), bad: true })
        else {
          const r = await auth.signInWithPassword({ email: authEmail(id), password: pw })
          if (r.error) setMsg({ text: friendlyError(r.error.message, 'signin', false), bad: true })
        }
      } else {
        const { data, error } = await auth.signUp({ email: authEmail(id), password: pw, options: { emailRedirectTo: redirectTo } })
        if (error) setMsg({ text: friendlyError(error.message, mode, email), bad: true })
        else if (data.user && data.user.identities?.length === 0) setMsg({ text: friendlyError('already registered', mode, email), bad: true })
        else if (!data.session) setMsg({ text: `Account created. Open the link we sent to ${id.trim()} to confirm it, then sign in.` })
      }
    } catch (err) {
      setMsg({ text: friendlyError(err instanceof Error ? err.message : String(err), mode, email), bad: true })
    } finally {
      setBusy(false)
    }
  }

  async function emailLink() {
    if (!email || checkId(id)) return setMsg({ text: 'Type your email address above first, then tap "Email me a sign-in link".', bad: true })
    const { error } = await auth.signInWithOtp({ email: authEmail(id), options: { emailRedirectTo: redirectTo } })
    setMsg(error ? { text: friendlyError(error.message, 'signin', true), bad: true } : { text: `Check ${id.trim()} for a sign-in link.` })
  }

  async function oauth(provider: 'google' | 'github') {
    const { error } = await auth.signInWithOAuth({ provider, options: { redirectTo } })
    if (error) setMsg({ text: error.message, bad: true })
  }

  return (
    <div className="signin">
      <div role="tablist" aria-label="Sign in or create an account" className="signin-tabs">
        <button type="button" role="tab" aria-selected={mode === 'signin'} aria-pressed={mode === 'signin'} onClick={() => pick('signin')}>Sign in</button>
        <button type="button" role="tab" aria-selected={mode === 'signup'} aria-pressed={mode === 'signup'} onClick={() => pick('signup')}>Create account</button>
      </div>

      <form onSubmit={submit} className="signin-form" noValidate>
        <label>User ID or email
          <input value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false}
            placeholder={mode === 'signup' ? 'e.g. ravi_fit' : 'Your user ID or email'} required />
        </label>
        <label>Password
          <span className="signin-pw">
            <input type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} required minLength={mode === 'signup' ? MIN_PASSWORD : undefined}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder={mode === 'signup' ? `At least ${MIN_PASSWORD} characters` : ''} />
            <button type="button" className="btn-link" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button>
          </span>
        </label>
        {mode === 'signup' && (
          <label>Type the password again
            <input type={show ? 'text' : 'password'} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required />
          </label>
        )}
        {mode === 'signup' && !email && <p className="muted signin-note">Remember your password: an account with only a user ID can't be recovered. Use an email address if you want to be able to get back in.</p>}
        {msg && <p role={msg.bad ? 'alert' : 'status'} className={msg.bad ? 'signin-msg bad' : 'signin-msg'}>{msg.text}</p>}
        <button type="submit" disabled={busy} style={{ minHeight: 48 }}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
        {mode === 'signin' && <button type="button" className="btn-link signin-forgot" onClick={emailLink}>Forgot password? Email me a sign-in link</button>}
      </form>

      <div className="signin-or"><span>or</span></div>
      <div className="signin-oauth">
        <button type="button" onClick={() => oauth('google')}>Continue with Google</button>
        <button type="button" onClick={() => oauth('github')}>Continue with GitHub</button>
      </div>
      {onSkip && <button type="button" className="btn-link signin-skip" onClick={onSkip}>Skip for now. I'll sign in later</button>}
    </div>
  )
}
