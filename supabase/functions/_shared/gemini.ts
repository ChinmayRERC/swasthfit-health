// Google Gemini API (AI Studio key). The key lives only in Edge Function secrets: GEMINI_API_KEY.
// Free tier: rate-limited, and Google may use the content to improve its products (see Legal.tsx).

export const FLASH = 'gemini-3.8-flash' // text + image understanding
export const LIVE = 'gemini-live-1' // speech-to-speech voice coach (Live API)

const BASE = 'https://generativelanguage.googleapis.com/v1beta'

export const geminiKey = () => Deno.env.get('GEMINI_API_KEY') ?? ''

export type Part = { text: string } | { inlineData: { mimeType: string; data: string } }
export interface Turn { role: 'user' | 'model'; parts: Part[] }

interface Options {
  system?: string
  json?: boolean
  temperature?: number
  maxTokens?: number
  timeoutMs?: number
}

function body(contents: Turn[], o: Options) {
  return JSON.stringify({
    contents,
    ...(o.system && { systemInstruction: { parts: [{ text: o.system }] } }),
    generationConfig: {
      temperature: o.temperature ?? 0.4,
      maxOutputTokens: o.maxTokens ?? 512,
      ...(o.json && { responseMimeType: 'application/json' }),
    },
  })
}

/** Error with the HTTP status from Google, so callers can tell rate limits (429) from other failures. */
export class GeminiError extends Error {
  constructor(readonly status: number, detail: string) {
    super(`Gemini ${status}: ${detail.slice(0, 500)}`)
  }
}

/** One-shot generation. Returns the model's text. */
export async function generate(contents: Turn[], o: Options = {}): Promise<string> {
  const res = await fetch(`${BASE}/models/${FLASH}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': geminiKey(), 'Content-Type': 'application/json' },
    body: body(contents, o),
    signal: AbortSignal.timeout(o.timeoutMs ?? 30000),
  })
  if (!res.ok) throw new GeminiError(res.status, await res.text())
  const data = await res.json()
  return (data.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('')
}

/** Streaming generation (server-sent events). Yields text pieces as they arrive. */
export async function* stream(contents: Turn[], o: Options = {}): AsyncGenerator<string> {
  const res = await fetch(`${BASE}/models/${FLASH}:streamGenerateContent?alt=sse`, {
    method: 'POST',
    headers: { 'x-goog-api-key': geminiKey(), 'Content-Type': 'application/json' },
    body: body(contents, o),
    signal: AbortSignal.timeout(o.timeoutMs ?? 60000),
  })
  if (!res.ok || !res.body) throw new GeminiError(res.status, await res.text())
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop()!
    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      const chunk = JSON.parse(line.slice(5))
      const text = (chunk.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('')
      if (text) yield text
    }
  }
}

/** Splits a data URL (or bare base64, assumed JPEG) into Gemini's inline image part. */
export function imagePart(image: string): Part {
  const m = image.match(/^data:([^;]+);base64,(.*)$/s)
  return { inlineData: { mimeType: m?.[1] ?? 'image/jpeg', data: m?.[2] ?? image } }
}

/** User-facing message for a failed call. */
export const friendly = (e: unknown, what: string) =>
  e instanceof GeminiError && e.status === 429
    ? `${what} has reached its free limit for now. Please try again in a minute.`
    : `${what} is not working right now. Please try again later.`
