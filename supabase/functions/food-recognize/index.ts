// food-recognize (synopsis 5.6): meal photo -> NVIDIA Nemotron Nano 12B VL -> dish, portion, calories, macros.
import { asUser, cors, json, nvidiaKeys, NVIDIA_URL } from '../_shared/http.ts'

const PROMPT = `You are an expert at recognising Indian and global foods and estimating nutrition.
Identify the food in this photo and estimate the portion shown. If several items, estimate the total.
Reply with ONLY this JSON, no other text:
{"name":"dish name","servingSize":"e.g. 2 idli or 1 bowl (250 g)","calories":250,"proteinG":12,"carbsG":28,"fatG":10,"fiberG":6,"confidence":0.9,"notes":"one short sentence"}
If the photo shows no food, reply {"error":"no food found"}.`

const MAX_IMAGE_CHARS = 8_000_000 // ~6 MB image as base64

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  if (!(await asUser(req))) return json({ error: 'Please sign in to use AI features' }, 401) // protects the NVIDIA quota

  const { image } = await req.json().catch(() => ({}))
  if (typeof image !== 'string' || !image) return json({ error: 'image (base64 or data URL) is required' }, 400)
  if (image.length > MAX_IMAGE_CHARS) return json({ error: 'Image too large; please use a smaller photo' }, 413)
  const url = image.startsWith('data:') ? image : `data:image/jpeg;base64,${image}`

  const keys = nvidiaKeys()
  if (!keys.length) return json({ error: 'Food recognition is not configured (NVIDIA_API_KEY missing)' }, 503)

  for (const key of keys) {
    try {
      const res = await fetch(NVIDIA_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'nvidia/nemotron-nano-12b-v2-vl',
          messages: [
            { role: 'system', content: '/no_think' }, // skip long reasoning: faster JSON answer
            { role: 'user', content: [{ type: 'text', text: PROMPT }, { type: 'image_url', image_url: { url } }] },
          ],
          temperature: 0.1,
          max_tokens: 512,
        }),
        signal: AbortSignal.timeout(30000),
      })
      if (!res.ok) {
        console.error('food-recognize: NVIDIA', res.status, await res.text())
        continue
      }
      const text: string = (await res.json()).choices?.[0]?.message?.content ?? ''
      const found = text.match(/\{[\s\S]*\}/)
      if (!found) continue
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
    }
  }
  return json({ error: 'Could not recognise the food. Please try again or log it manually.' }, 502)
})
