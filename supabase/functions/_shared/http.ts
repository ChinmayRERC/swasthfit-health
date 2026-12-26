import { createClient } from 'jsr:@supabase/supabase-js@2'

export const cors = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  Vary: 'Origin',
}

// Which websites may call these functions from a browser: the live site, its Vercel previews, the Android app
// (Capacitor serves it from https://localhost) and local development. Add more with the ALLOWED_ORIGINS secret
// (comma-separated). This is a second line of defence: the real protection is the sign-in check, because the
// sign-in token is never sent automatically (the preview pattern would also match another project named swasthfit-health-*).
const PROD = 'https://swasthfit-health.vercel.app'
function allowed(origin: string) {
  const extra = (Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  return origin === PROD || extra.includes(origin) ||
    /^https:\/\/swasthfit-health(-[a-z0-9-]+)?\.vercel\.app$/.test(origin) ||
    /^(https?|capacitor):\/\/localhost(:\d+)?$/.test(origin) || /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)
}

/** Deno.serve with the CORS origin set on every response, and a safe answer if the handler throws. */
export function serve(handler: (req: Request) => Promise<Response>) {
  Deno.serve(async (req) => {
    let res: Response
    try {
      res = await handler(req)
    } catch (e) {
      console.error('unhandled:', (e as Error)?.message?.slice(0, 300)) // no request bodies in logs
      res = json({ error: 'Something went wrong. Please try again.' }, 500)
    }
    const origin = req.headers.get('Origin') ?? ''
    res.headers.set('Access-Control-Allow-Origin', allowed(origin) ? origin : PROD)
    return res
  })
}

// Daily AI requests per signed-in user, per function (protects the shared Gemini quota from one heavy user).
const DAILY: Record<string, number> = { agent: 200, 'ai-planner': 20, 'coach-vision': 120, 'food-recognize': 60, 'live-token': 40 }

/** Counts this call against the user's daily allowance. Returns an error response when it's used up. */
// deno-lint-ignore no-explicit-any
export async function overLimit(db: { rpc: (name: string, args: Record<string, unknown>) => any }, fn: keyof typeof DAILY): Promise<Response | null> {
  const { data, error } = await db.rpc('ai_count', { fn })
  if (error) { console.warn('ai_count unavailable, not limiting:', error.message); return null } // migration not applied yet
  return typeof data === 'number' && data > DAILY[fn]
    ? json({ error: `You've reached today's limit for this AI feature (${DAILY[fn]} uses). It resets at midnight UTC.` }, 429)
    : null
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

/** Supabase client acting as the caller (RLS applies). Checks the sign-in token in code, which works with the
 * new asymmetric JWT signing keys (the gateway's verify_jwt does not). Returns null if not signed in. */
export async function asUser(req: Request) {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data } = await db.auth.getUser()
  return data.user ? { db, user: data.user } : null
}
