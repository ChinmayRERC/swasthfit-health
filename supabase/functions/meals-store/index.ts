// meals-store (synopsis 5.2): server API to list and save the signed-in user's meals.
// Uses the caller's own token, so Row-Level Security applies (no service-role key).
import { asUser, cors, json, serve } from '../_shared/http.ts'

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const me = await asUser(req)
  if (!me) return json({ error: 'Sign in required' }, 401)
  const { db, user } = me

  if (req.method === 'GET') {
    const { data, error } = await db.from('meals').select('data').order('updated_at', { ascending: false }).limit(200)
    return error ? json({ error: error.message }, 500) : json({ meals: data.map((r) => r.data).filter((m) => !m?.deleted) }) // skip deletion markers
  }
  if (req.method === 'POST') {
    const { meal } = await req.json().catch(() => ({}))
    if (typeof meal?.id !== 'string' || typeof meal?.name !== 'string') return json({ error: 'meal with id and name is required' }, 400)
    const { error } = await db.from('meals').upsert({ user_id: user.id, id: meal.id, data: meal, updated_at: new Date().toISOString() })
    return error ? json({ error: error.message }, 500) : json({ ok: true })
  }
  return json({ error: 'Method not allowed' }, 405)
})
