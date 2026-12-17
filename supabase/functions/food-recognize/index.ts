// food-recognize (synopsis 5.6): meal photo -> Google Gemini Flash -> dish, portion, calories, macros.
import { asUser, cors, json } from '../_shared/http.ts'
import { friendly, generate, geminiKey, imagePart } from '../_shared/gemini.ts'

const PROMPT = `You are an expert at recognising Indian and global foods and estimating nutrition.
Identify the food in this photo and estimate the portion shown. If several items, estimate the total.
Reply with ONLY this JSON, no other text:
{"name":"dish name","servingSize":"e.g. 2 idli or 1 bowl (250 g)","calories":250,"proteinG":12,"carbsG":28,"fatG":10,"fiberG":6,"confidence":0.9,"notes":"one short sentence"}
If the photo shows no food, reply {"error":"no food found"}.`

const MAX_IMAGE_CHARS = 8_000_000 // ~6 MB image as base64

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  if (!(await asUser(req))) return json({ error: 'Please sign in to use AI features' }, 401) // protects the Gemini quota

  const { image } = await req.json().catch(() => ({}))
  if (typeof image !== 'string' || !image) return json({ error: 'image (base64 or data URL) is required' }, 400)
  if (image.length > MAX_IMAGE_CHARS) return json({ error: 'Image too large; please use a smaller photo' }, 413)
  if (!geminiKey()) return json({ error: 'Food recognition is not configured (GEMINI_API_KEY missing)' }, 503)

  try {
    const text = await generate([{ role: 'user', parts: [{ text: PROMPT }, imagePart(image)] }], { json: true, temperature: 0.1, maxTokens: 2048 })
    const found = text.match(/\{[\s\S]*\}/)
    if (!found) throw new Error(`food-recognize: no JSON in ${text.slice(0, 200)}`)
    const r = JSON.parse(found[0])
    if (r.error) return json({ error: 'No food found in the photo' }, 422)
    const num = (v: unknown) => Math.max(0, Math.round(Number(v) || 0))
    return json({
      name: String(r.name ?? 'Unknown food'),
      servingSize: String(r.servingSize ?? ''),
      calories: num(r.calories),
      proteinG: num(r.proteinG),
      carbsG: num(r.carbsG),
      fatG: num(r.fatG),
      fiberG: num(r.fiberG),
      confidence: Math.min(1, Math.max(0, Number(r.confidence) || 0)),
      notes: String(r.notes ?? ''),
    })
  } catch (e) {
    console.error('food-recognize:', e)
    return json({ error: `${friendly(e, 'Food recognition')} You can still log it manually.` }, 502)
  }
})
