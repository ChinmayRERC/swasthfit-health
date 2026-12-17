// coach-vision (synopsis 5.4): optional AI form check. The user taps a button and ONE frame is sent to
// NVIDIA Nemotron Nano 12B VL, which returns a single coaching cue. Nothing is stored.
import { asUser, cors, json, nvidiaKeys, NVIDIA_URL } from '../_shared/http.ts'

const MAX_IMAGE_CHARS = 2_000_000 // one camera frame as JPEG is far smaller

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  if (!(await asUser(req))) return json({ error: 'Please sign in to use AI features' }, 401) // protects the NVIDIA quota

  const { image, exercise } = await req.json().catch(() => ({}))
  if (typeof image !== 'string' || !image.startsWith('data:image/')) return json({ error: 'image data URL is required' }, 400)
  if (image.length > MAX_IMAGE_CHARS) return json({ error: 'Image too large' }, 413)
  const name = typeof exercise === 'string' ? exercise.slice(0, 60) : 'an exercise'

  const keys = nvidiaKeys()
  if (!keys.length) return json({ error: 'AI form check is not configured (NVIDIA_API_KEY missing)' }, 503)

  const prompt = `You are a certified fitness coach. The person in this photo is doing: ${name}.
Look at their body position and give ONE short, specific form correction (max 15 words) they can act on now.
If their form looks good, give one short encouragement instead. If no person is visible, say so.
Reply with ONLY this JSON: {"cue":"..."}`

  for (const key of keys) {
    try {
      const res = await fetch(NVIDIA_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'nvidia/nemotron-nano-12b-v2-vl',
          messages: [
            { role: 'system', content: '/no_think' },
            { role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: image } }] },
          ],
          temperature: 0.2,
          max_tokens: 100,
        }),
        signal: AbortSignal.timeout(20000),
      })
      if (!res.ok) {
        console.error('coach-vision: NVIDIA', res.status, await res.text())
        continue
      }
      const text: string = (await res.json()).choices?.[0]?.message?.content ?? ''
      const found = text.match(/\{[\s\S]*\}/)
      const cue = found ? String(JSON.parse(found[0]).cue ?? '') : text.trim()
      if (cue) return json({ cue: cue.slice(0, 160) })
    } catch (e) {
      console.error('coach-vision:', e)
    }
  }
  return json({ error: 'AI form check is busy. Please try again.' }, 502)
})
