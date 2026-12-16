import { createClient } from 'jsr:@supabase/supabase-js@2'

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// NVIDIA API keys live only in Edge Function secrets (synopsis 5.2). Extra keys are tried if one is rate-limited.
export const nvidiaKeys = () =>
  ['NVIDIA_API_KEY', 'NVIDIA_API_KEY_1', 'NVIDIA_API_KEY_2'].map((k) => Deno.env.get(k)).filter(Boolean) as string[]

export const NVIDIA_URL = 'https://integrate.api.nvidia.com/v1/chat/completions'

/** Supabase client acting as the caller (RLS applies). Checks the sign-in token in code, which works with the
 * new asymmetric JWT signing keys (the gateway's verify_jwt does not). Returns null if not signed in. */
export async function asUser(req: Request) {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data } = await db.auth.getUser()
  return data.user ? { db, user: data.user } : null
}
