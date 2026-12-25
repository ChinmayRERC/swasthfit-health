// agent (synopsis 5.7): AI coach text chat. Question + user context -> Google Gemini Flash, streamed back (SSE).
// Text keeps the OpenAI-style shape (choices[0].delta.content). With `tools`, the model can also ask the app to act:
// every event carries the raw Gemini `part`, and functionCall parts are run in the browser (src/lib/ai.ts), whose
// results come back as the next request's `contents`.
import { asUser, cors, json, overLimit, serve } from '../_shared/http.ts'
import { friendly, geminiKey, stream, type Turn } from '../_shared/gemini.ts'
import { APP_CONTEXT } from '../_shared/app.ts'

const SYSTEM = `You are SwasthFit Coach, the friendly fitness and nutrition assistant inside the SwasthFit app. You are NOT a doctor.
- Give practical, safe, encouraging advice on workouts, form, Indian and global food, sleep and recovery.
- Use the user's profile and recent activity below when it helps. Keep answers short (under 150 words) and use simple English.
- Never diagnose, prescribe medicines, or advise on medical conditions, injuries, pregnancy or eating disorders: tell the user to see a doctor.
- If the user mentions chest pain, fainting or severe pain, tell them to stop exercising and seek medical help immediately.`

const ACT = `
- You can act in the app with your tools: open pages, read the screen, tap, type, scroll, log meals and daily numbers, find and open exercises, start workouts and form checks. When the user asks you to do something, do it with the tools; never say you cannot navigate or use the app.
- Use find_in_library to get ids before open_exercise or start_workout. After acting, confirm in one short sentence. Ask before tapping anything that deletes or signs out.`

interface Msg { role: 'user' | 'assistant'; content: string }

/** Gemini-native turns from the browser (text, functionCall, functionResponse parts). Loosely checked, size-capped. */
function readContents(raw: unknown): Turn[] | null {
  if (!Array.isArray(raw) || JSON.stringify(raw).length > 120_000) return null
  const turns: Turn[] = raw.slice(-24).filter((t) => (t?.role === 'user' || t?.role === 'model') && Array.isArray(t.parts) && t.parts.length)
  while (turns.length && turns[0].role !== 'user') turns.shift() // Gemini needs the user to speak first
  return turns.length ? turns : null
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const me = await asUser(req)
  if (!me) return json({ error: 'Please sign in to use AI features' }, 401) // protects the Gemini quota
  const limited = await overLimit(me.db, 'agent')
  if (limited) return limited

  const body = await req.json().catch(() => ({}))
  const messages: Msg[] = Array.isArray(body.messages)
    ? body.messages
        .filter((m: Msg) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string')
        .slice(-10)
        .map((m: Msg) => ({ role: m.role, content: m.content.slice(0, 2000) }))
    : []
  const contents = readContents(body.contents)
  if (!contents && (!messages.length || messages.at(-1)!.role !== 'user')) return json({ error: 'messages must end with a user message' }, 400)
  const tools = Array.isArray(body.tools) && JSON.stringify(body.tools).length < 30_000 ? body.tools.slice(0, 24) : undefined
  const context = JSON.stringify(body.context ?? {}).slice(0, 9000) // profile, recent days, matching library items

  if (!geminiKey()) return json({ error: 'AI coach is not configured (GEMINI_API_KEY missing)' }, 503)

  const turns: Turn[] = contents ?? messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }))
  const pieces = stream(turns, { tools, system: `${SYSTEM}${tools ? ACT : ''}\n\n${APP_CONTEXT}\n\nToday: ${new Date().toDateString()}\nUser context (JSON; fromAppLibrary = the app's own entries for what the user asked, prefer these): ${context}`, temperature: 0.5, maxTokens: 2048 })

  // Wait for the first piece so a failed call still returns a proper error instead of an empty stream.
  let first: IteratorResult<Record<string, unknown>>
  try {
    first = await pieces.next()
  } catch (e) {
    console.error('agent:', e)
    return json({ error: friendly(e, 'The coach') }, 502)
  }

  const enc = new TextEncoder()
  const sse = (part: Record<string, unknown>) => {
    const text = typeof part.text === 'string' && !part.thought ? part.text : ''
    return enc.encode(`data: ${JSON.stringify(text ? { choices: [{ delta: { content: text } }], part } : { part })}\n\n`)
  }
  const out = new ReadableStream({
    async start(controller) {
      try {
        if (!first.done) controller.enqueue(sse(first.value))
        for await (const part of pieces) controller.enqueue(sse(part))
      } catch (e) {
        console.error('agent: stream', e)
      }
      controller.enqueue(enc.encode('data: [DONE]\n\n'))
      controller.close()
    },
  })
  return new Response(out, { headers: { ...cors, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } })
})
