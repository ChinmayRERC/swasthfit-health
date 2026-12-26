// Calls to the AI Edge Functions (synopsis 5.6, 5.7). They need sign-in; API keys stay on the server.
import { supabase } from './supabase'
import { get, getLog } from './store'
import type { Meal } from '../types'

async function call(fn: string, body: unknown): Promise<Response> {
  const session = supabase && (await supabase.auth.getSession()).data.session
  if (!session) throw new Error('Please sign in to use AI features')
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${fn}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `${fn} failed (${res.status})`)
  return res
}

export type FoodEstimate = Pick<Meal, 'name' | 'servingSize' | 'calories' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG'> & {
  confidence: number
  notes: string
}

/** Meal photo (data URL or base64) -> nutrition estimate. Show it to the user to confirm before saving. */
export async function recognizeFood(image: string): Promise<FoodEstimate> {
  return (await call('food-recognize', { image })).json()
}

/** Answers about goal, days, time and kit -> the AI's raw week plan. Clean it with toPlan (src/lib/aiPlan.ts). */
export async function planWeek(ask: import('./aiPlan').PlanAsk, catalogue: string[]): Promise<unknown> {
  return (await call('ai-planner', { ...ask, catalogue })).json()
}

export interface ChatMessage { role: 'user' | 'assistant'; content: string; actions?: string[] }

type Part = Record<string, unknown> & { text?: string; thought?: boolean; functionCall?: { id?: string; name: string; args?: Record<string, unknown> } }
interface Turn { role: 'user' | 'model'; parts: Part[] }

/** App tools the chat may use (same as the voice coach), and how to run them in the page. */
export interface CoachActions {
  tools: unknown[]
  run: (call: { name: string; args?: Record<string, unknown> }) => Record<string, unknown>
  onAction?: (call: { name: string; args?: Record<string, unknown> }, result: Record<string, unknown>) => void
}

/** Streams one model turn: text goes to `onText`; returns all raw parts (functionCall parts included). */
async function oneTurn(contents: Turn[], context: unknown, tools: unknown[] | undefined, onText: (piece: string) => void) {
  const res = await call('agent', { contents, context, tools })
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
  const parts: Part[] = []
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop()! // keep a partial line for the next chunk
    for (const line of lines) {
      const data = line.startsWith('data:') ? line.slice(5).trim() : ''
      if (!data || data === '[DONE]') continue
      const event = JSON.parse(data)
      if (event.part) parts.push(event.part)
      const text = event.choices?.[0]?.delta?.content
      if (text) onText(text)
    }
  }
  return parts
}

/**
 * Ask the AI coach; `onText` receives the answer so far as it streams in. With `act`, the coach can use the app's
 * tools: its function calls run here, the results go back to it, and it continues (up to 6 rounds).
 */
export async function askCoach(messages: ChatMessage[], context: unknown, onText: (soFar: string) => void, act?: CoachActions): Promise<string> {
  const contents: Turn[] = messages
    .filter((m) => m.content)
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }))
  let text = ''
  for (let round = 0; round < 6; round++) {
    const parts = await oneTurn(contents, context, act?.tools, (piece) => onText((text += piece)))
    const calls = parts.filter((p) => p.functionCall).map((p) => p.functionCall!)
    if (!act || !calls.length) break
    contents.push({ role: 'model', parts }) // raw parts keep Gemini's thought signatures
    const results = calls.map((c) => {
      let result: Record<string, unknown>
      try { result = act.run(c) } catch (e) { result = { ok: false, error: String(e) } }
      act.onAction?.(c, result)
      return { functionResponse: { ...(c.id && { id: c.id }), name: c.name, response: result } }
    })
    contents.push({ role: 'user', parts: results })
    if (text && !text.endsWith('\n')) onText((text += '\n'))
  }
  return text
}

/** Optional AI form check: sends ONE camera frame (JPEG data URL) and returns a single coaching cue. */
export async function checkForm(image: string, exercise: string): Promise<string> {
  return (await (await call('coach-vision', { image, exercise })).json()).cue
}

/** What the coach knows about the user: profile, today, last week of meals, recent workouts. */
export function coachContext() {
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)
  return {
    profile: get('profile'),
    today: getLog(),
    recentMeals: get('meals').filter((m) => m.date >= weekAgo).map(({ date, type, name, calories, proteinG }) => ({ date, type, name, calories, proteinG })),
    recentWorkouts: get('sessions').slice(-5).map(({ date, sets, durationSec }) => ({ date, durationSec, sets })),
  }
}

/** One-use token for a Gemini Live voice session (the API key stays on the server). */
export async function liveToken(): Promise<{ token: string; model: string }> {
  return (await call('live-token', {})).json()
}
