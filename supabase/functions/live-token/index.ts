// live-token: hands out a short-lived Gemini Live token so the browser can talk to the voice coach directly
// (audio streams browser <-> Google; it never passes through our server). The real GEMINI_API_KEY stays here.
import { GoogleGenAI } from 'npm:@google/genai@3.11.1'
import { asUser, cors, json, overLimit, serve } from '../_shared/http.ts'
import { friendly, geminiKey, LIVE } from '../_shared/gemini.ts'

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const me = await asUser(req)
  if (!me) return json({ error: 'Please sign in to use AI features' }, 401) // protects the Gemini quota
  const limited = await overLimit(me.db, 'live-token')
  if (limited) return limited
  if (!geminiKey()) return json({ error: 'Voice coach is not configured (GEMINI_API_KEY missing)' }, 503)

  try {
    const ai = new GoogleGenAI({ apiKey: geminiKey(), httpOptions: { apiVersion: 'v1beta' } })
    const now = Date.now()
    const token = await ai.authTokens.create({
      config: {
        uses: 1, // one session; reconnecting with a resumption handle does not count as a use
        newSessionExpireTime: new Date(now + 60_000).toISOString(),
        expireTime: new Date(now + 30 * 60_000).toISOString(),
        liveConnectConstraints: { model: LIVE }, // the token can only open the voice coach model
        // Without this, constraints lock EVERY setting: Google then ignores the app's instructions and tools and
        // the coach answers "I can't control the app". [] locks only what the constraints set (the model).
        lockAdditionalFields: [],
      },
    })
    if (!token.name) throw new Error('live-token: no token name in response')
    return json({ token: token.name, model: LIVE })
  } catch (e) {
    console.error('live-token:', e)
    return json({ error: friendly(e, 'The voice coach') }, 502)
  }
})
