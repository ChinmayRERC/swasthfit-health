// agent (synopsis 5.7): AI coach. Question + user context -> Meta LLaMA 3.1 70B Instruct, streamed back (SSE).
import { asUser, cors, json, nvidiaKeys, NVIDIA_URL } from '../_shared/http.ts'

const SYSTEM = `You are SwasthFit Coach, a friendly fitness and nutrition assistant for Indian users. You are NOT a doctor.
- Give practical, safe, encouraging advice on workouts, form, Indian and global food, sleep and recovery.
- Use the user's profile and recent activity below when it helps. Keep answers short (under 150 words) and use simple English.
- Never diagnose, prescribe medicines, or advise on medical conditions, injuries, pregnancy or eating disorders: tell the user to see a doctor.
- If the user mentions chest pain, fainting or severe pain, tell them to stop exercising and seek medical help immediately.`

interface Msg { role: 'user' | 'assistant'; content: string }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  if (!(await asUser(req))) return json({ error: 'Please sign in to use AI features' }, 401) // protects the NVIDIA quota

  const body = await req.json().catch(() => ({}))
  const messages: Msg[] = Array.isArray(body.messages)
    ? body.messages
        .filter((m: Msg) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string')
        .slice(-10)
        .map((m: Msg) => ({ role: m.role, content: m.content.slice(0, 2000) }))
    : []
  if (!messages.length || messages.at(-1)!.role !== 'user') return json({ error: 'messages must end with a user message' }, 400)
  const context = JSON.stringify(body.context ?? {}).slice(0, 4000)

  const keys = nvidiaKeys()
  if (!keys.length) return json({ error: 'AI coach is not configured (NVIDIA_API_KEY missing)' }, 503)

  for (const key of keys) {
    try {
      const res = await fetch(NVIDIA_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'meta/llama-3.1-70b-instruct',
          messages: [{ role: 'system', content: `${SYSTEM}\n\nUser context (JSON): ${context}` }, ...messages],
          temperature: 0.5,
          max_tokens: 512,
          stream: true,
        }),
        signal: AbortSignal.timeout(60000),
      })
      if (res.ok && res.body) {
        // Pass NVIDIA's OpenAI-style SSE stream straight through to the browser.
        return new Response(res.body, { headers: { ...cors, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } })
      }
      console.error('agent: NVIDIA', res.status, await res.text())
    } catch (e) {
      console.error('agent:', e)
    }
  }
  return json({ error: 'The coach is busy right now. Please try again in a minute.' }, 502)
})
