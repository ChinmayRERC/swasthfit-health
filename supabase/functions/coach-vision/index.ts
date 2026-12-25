// coach-vision (synopsis 5.4): optional AI form check. The user taps a button and ONE frame is sent to
// Google Gemini Flash, which returns a single coaching cue. Nothing is stored.
import { asUser, cors, json, overLimit, serve } from '../_shared/http.ts'
import { friendly, generate, geminiKey, imagePart } from '../_shared/gemini.ts'
import { APP_CONTEXT } from '../_shared/app.ts'

const MAX_IMAGE_CHARS = 2_000_000 // one camera frame as JPEG is far smaller

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const me = await asUser(req)
  if (!me) return json({ error: 'Please sign in to use AI features' }, 401) // protects the Gemini quota
  const limited = await overLimit(me.db, 'coach-vision')
  if (limited) return limited

  const { image, exercise } = await req.json().catch(() => ({}))
  if (typeof image !== 'string' || !image.startsWith('data:image/')) return json({ error: 'image data URL is required' }, 400)
  if (image.length > MAX_IMAGE_CHARS) return json({ error: 'Image too large' }, 413)
  const name = typeof exercise === 'string' ? exercise.slice(0, 60) : 'an exercise'

  if (!geminiKey()) return json({ error: 'AI form check is not configured (GEMINI_API_KEY missing)' }, 503)

  const prompt = `The person in this camera frame from SwasthFit's Vision Coach is doing: ${name}.
Look at their body position and give ONE short, specific form correction (max 15 words) they can act on now.
If their form looks good, give one short encouragement instead. If no person is visible, say so.
Reply with ONLY this JSON: {"cue":"..."}`

  try {
    const text = await generate([{ role: 'user', parts: [{ text: prompt }, imagePart(image)] }], {
      system: `You are a certified fitness coach giving live form cues in the SwasthFit app.\n\n${APP_CONTEXT}`,
      json: true, temperature: 0.2, maxTokens: 1024, timeoutMs: 20000, // room for thinking tokens
    })
    const found = text.match(/\{[\s\S]*\}/)
    const cue = found ? String(JSON.parse(found[0]).cue ?? '') : text.trim()
    if (cue) return json({ cue: cue.slice(0, 160) })
    throw new Error('coach-vision: empty answer')
  } catch (e) {
    console.error('coach-vision:', e)
    return json({ error: friendly(e, 'AI form check') }, 502)
  }
})
