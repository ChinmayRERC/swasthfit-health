// Sign-in with a user ID (or email) and password. Supabase Auth signs in by email, so a plain user ID is
// stored as <id>@users.swasthfit-health.vercel.app. No mail is ever sent there: the userid-signup Edge Function
// creates user-ID accounts already confirmed, so "Confirm email" can stay on for real email addresses.
export const ID_DOMAIN = 'users.swasthfit-health.vercel.app'
export const MIN_PASSWORD = 8

const ID_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/

/** True when the text is an email address rather than a user ID. */
export const isEmail = (s: string) => s.trim().includes('@')

/** The email Supabase uses for this user ID or email. */
export function authEmail(id: string): string {
  const s = id.trim().toLowerCase()
  return isEmail(s) ? s : `${s}@${ID_DOMAIN}`
}

/** What to show for a signed-in account: the user ID, or the real email. */
export function displayId(email: string | undefined): string {
  if (!email) return 'your account'
  return email.endsWith(`@${ID_DOMAIN}`) ? email.slice(0, -ID_DOMAIN.length - 1) : email
}

/** Problem with a user ID or email, or '' when it is fine. */
export function checkId(id: string): string {
  const s = id.trim().toLowerCase()
  if (!s) return 'Enter a user ID or email.'
  if (isEmail(s)) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? '' : 'That email address does not look right.'
  if (s.length < 3 || s.length > 30) return 'User ID must be 3 to 30 characters.'
  return ID_RE.test(s) ? '' : 'User ID can use letters, numbers, dot, dash and underscore, and must start with a letter or number.'
}

/** Problem with a new password, or '' when it is fine. */
export function checkPassword(pw: string, again?: string): string {
  if (pw.length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters.`
  if (again !== undefined && pw !== again) return 'The two passwords do not match.'
  return ''
}

/** Turns a Supabase Auth error into a plain message. */
export function friendlyError(message: string, mode: 'signin' | 'signup', email: boolean): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return `Wrong ${email ? 'email' : 'user ID'} or password.`
  if (m.includes('already registered') || m.includes('already exists')) return `That ${email ? 'email' : 'user ID'} already has an account. Sign in instead.`
  if (m.includes('email not confirmed')) return email ? 'Open the link we emailed you to confirm your account, then sign in.' : 'This account is not active yet. Please try again later.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many tries. Please wait a minute and try again.'
  if (m.includes('password')) return message
  if (m.includes('fetch') || m.includes('network')) return 'No connection. Check your internet and try again.'
  return mode === 'signup' ? `Could not create the account: ${message}` : `Could not sign in: ${message}`
}
