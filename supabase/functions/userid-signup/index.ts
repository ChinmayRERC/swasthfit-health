// userid-signup: creates an account for a user ID (no email), already confirmed, so user-ID sign-up works while
// "Confirm email" stays on for real email addresses. The user ID is stored as <id>@users.swasthfit-health.vercel.app
// (src/lib/account.ts); no mail is ever sent there. Uses the service role key, which only this server has.
// The app then signs in with the password as usual.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { cors, json, serve } from '../_shared/http.ts'

const ID_DOMAIN = 'users.swasthfit-health.vercel.app'
const ID_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/ // same rules as checkId() in src/lib/account.ts
const MIN_PASSWORD = 8 // same as MIN_PASSWORD in src/lib/account.ts
// New user-ID accounts allowed per hour: from one network (a class on one Wi-Fi fits) and from everyone together.
// The per-network cap trusts the forwarded address; the total cap holds even if that is faked.
const PER_NETWORK = 50
const TOTAL = 500

const busy = () => json({ error: 'Could not create the account right now. Please try again in a minute.' }, 503)

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const { id, password } = await req.json().catch(() => ({}))
  const userId = typeof id === 'string' ? id.trim().toLowerCase() : ''
  if (!ID_RE.test(userId)) {
    return json({ error: 'User ID must be 3 to 30 characters: letters, numbers, dot, dash or underscore, starting with a letter or number.' }, 400)
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD || password.length > 72) {
    return json({ error: `Password must be ${MIN_PASSWORD} to 72 characters.` }, 400)
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown'
  const { data: allowed, error: limitError } = await admin.rpc('signup_allowed', { ip, per_ip: PER_NETWORK, total: TOTAL })
  if (limitError) { console.error('signup_allowed:', limitError.message); return busy() }
  if (!allowed) return json({ error: 'Too many new accounts right now. Please try again in an hour, or use an email address.' }, 429)

  const email = `${userId}@${ID_DOMAIN}`
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (!error) return json({ ok: true })
  if (/password/i.test(error.message)) return json({ error: error.message }, 400)
  if (!/already|registered|exists/i.test(error.message)) { console.error('createUser:', error.message); return busy() }

  // Taken. If it is an account the old sign-up left waiting for an email that could never arrive, it was never
  // usable and holds no data, so it goes to this person.
  const { data: stale, error: lookupError } = await admin.rpc('unconfirmed_account', { addr: email })
  if (lookupError) { console.error('unconfirmed_account:', lookupError.message); return busy() }
  if (!stale) return json({ error: 'That user ID already has an account. Sign in instead, or pick another user ID.' }, 409)
  const { error: claimError } = await admin.auth.admin.updateUserById(stale, { password, email_confirm: true })
  if (claimError) { console.error('claim:', claimError.message); return busy() }
  return json({ ok: true })
})
