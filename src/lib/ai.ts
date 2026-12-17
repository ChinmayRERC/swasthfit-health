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

export interface ChatMessage { role: 'user' | 'assistant'; content: string }

/** Ask the AI coach; `onText` receives the answer as it streams in. Resolves with the full answer. */
export async function askCoach(messages: ChatMessage[], context: unknown, onText: (soFar: string) => void): Promise<string> {
  const res = await call('agent', { messages, context })
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = '', text = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop()! // keep a partial line for the next chunk
    for (const line of lines) {
      const data = line.startsWith('data:') ? line.slice(5).trim() : ''
      if (!data || data === '[DONE]') continue
      text += JSON.parse(data).choices?.[0]?.delta?.content ?? ''
      onText(text)
    }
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
