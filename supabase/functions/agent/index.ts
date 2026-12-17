// agent (synopsis 5.7): AI coach text chat. Question + user context -> Google Gemini Flash, streamed back (SSE).
// The stream keeps the OpenAI-style shape (choices[0].delta.content) that src/lib/ai.ts reads.
import { asUser, cors, json } from '../_shared/http.ts'
import { friendly, geminiKey, stream, type Turn } from '../_shared/gemini.ts'
import { APP_CONTEXT } from '../_shared/app.ts'

const SYSTEM = `You are SwasthFit Coach, the friendly fitness and nutrition assistant inside the SwasthFit app. You are NOT a doctor.
- Give practical, safe, encouraging advice on workouts, form, Indian and global food, sleep and recovery.
- Use the user's profile and recent activity below when it helps. Keep answers short (under 150 words) and use simple English.
- Never diagnose, prescribe medicines, or advise on medical conditions, injuries, pregnancy or eating disorders: tell the user to see a doctor.
- If the user mentions chest pain, fainting or severe pain, tell them to stop exercising and seek medical help immediately.`

interface Msg { role: 'user' | 'assistant'; content: string }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  if (!(await asUser(req))) return json({ error: 'Please sign in to use AI features' }, 401) // protects the Gemini quota

  const body = await req.json().catch(() => ({}))
  const messages: Msg[] = Array.isArray(body.messages)
    ? body.messages
        .filter((m: Msg) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string')
        .slice(-10)
        .map((m: Msg) => ({ role: m.role, content: m.content.slice(0, 2000) }))
    : []
  if (!messages.length || messages.at(-1)!.role !== 'user') return json({ error: 'messages must end with a user message' }, 400)
  const context = JSON.stringify(body.context ?? {}).slice(0, 9000) // profile, recent days, matching library items

  if (!geminiKey()) return json({ error: 'AI coach is not configured (GEMINI_API_KEY missing)' }, 503)

  const turns: Turn[] = messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }))
  const pieces = stream(turns, { system: `${SYSTEM}\n\n${APP_CONTEXT}\n\nToday: ${new Date().toDateString()}\nUser context (JSON; fromAppLibrary = the app's own entries for what the user asked, prefer these): ${context}`, temperature: 0.5, maxTokens: 2048 })

  // Wait for the first piece so a failed call still returns a proper error instead of an empty stream.
  let first: IteratorResult<string>
  try {
    first = await pieces.next()
  } catch (e) {
    console.error('agent:', e)
    return json({ error: friendly(e, 'The coach') }, 502)
  }

  const enc = new TextEncoder()
  const sse = (text: string) => enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`)
  const out = new ReadableStream({
    async start(controller) {
      try {
        if (!first.done) controller.enqueue(sse(first.value))
        for await (const text of pieces) controller.enqueue(sse(text))
      } catch (e) {
        console.error('agent: stream', e)
      }
      controller.enqueue(enc.encode('data: [DONE]\n\n'))
      controller.close()
    },
  })
  return new Response(out, { headers: { ...cors, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } })
})
