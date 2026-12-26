// NVIDIA API catalog (build.nvidia.com), OpenAI-compatible. The key lives only in Edge Function secrets: NVIDIA_API_KEY.
// Free trial keys are rate-limited; the content may be used under NVIDIA's API trial terms.

export const NVIDIA_VISION = 'nvidia/nemotron-3.5-super-vl-120b-a12b' // reads images; reasoning switched off below

const URL = 'https://integrate.api.nvidia.com/v1/chat/completions'

export const nvidiaKey = () => Deno.env.get('NVIDIA_API_KEY') ?? ''

/** Error with the HTTP status from NVIDIA, so callers can tell rate limits and outages apart. */
export class NvidiaError extends Error {
  constructor(readonly status: number, detail: string) {
    super(`NVIDIA ${status}: ${detail.slice(0, 500)}`)
  }
}

/** Until when NVIDIA is left alone after a 429 (per warm function instance), so callers go straight to the backup
 * instead of spending a request on a sure refusal. */
let restingUntil = 0

/** One image + prompt -> the model's JSON object (as text). No reasoning tokens, JSON mode on. */
export function visionJson(o: { system: string; prompt: string; image: string; timeoutMs?: number }): Promise<string> {
  const url = o.image.startsWith('data:') ? o.image : `data:image/jpeg;base64,${o.image}`
  return complete(o.system, [{ type: 'text', text: o.prompt }, { type: 'image_url', image_url: { url } }], { timeoutMs: o.timeoutMs, temperature: 0.2, maxTokens: 1024 })
}

/** Text prompt -> the model's JSON object (as text). The same Nemotron model plans from text alone (AI week planner). */
export function chatJson(o: { system: string; prompt: string; timeoutMs?: number; temperature?: number; maxTokens?: number }): Promise<string> {
  return complete(o.system, o.prompt, o)
}

async function complete(system: string, content: unknown, o: { timeoutMs?: number; temperature?: number; maxTokens?: number }): Promise<string> {
  if (restingUntil > Date.now()) throw new NvidiaError(429, 'resting after a rate limit')
  const res = await fetch(URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${nvidiaKey()}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      model: NVIDIA_VISION,
      messages: [{ role: 'system', content: system }, { role: 'user', content }],
      reasoning_effort: 'none', // straight answer, faster
      response_format: { type: 'json_object' },
      temperature: o.temperature ?? 0.2,
      max_tokens: o.maxTokens ?? 1024,
      stream: false,
    }),
    signal: AbortSignal.timeout(o.timeoutMs ?? 30000),
  })
  if (res.status === 429) {
    const wait = Number(res.headers.get('retry-after'))
    restingUntil = Date.now() + (wait > 0 ? Math.min(60, Math.max(5, wait)) * 1000 : 20_000)
  }
  if (!res.ok) throw new NvidiaError(res.status, await res.text())
  const data = await res.json()
  return String(data.choices?.[0]?.message?.content ?? '')
}
