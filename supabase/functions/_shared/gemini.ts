// Google Gemini API (AI Studio key). The key lives only in Edge Function secrets: GEMINI_API_KEY.
// Free tier: rate-limited, and Google may use the content to improve its products (see Legal.tsx).

export const FLASH = 'gemini-3.8-flash' // text + image understanding
export const BACKUP = 'gemini-3.5-flash-lite' // lighter model with its own free quota, used when FLASH is busy
export const LIVE = 'gemini-live-1' // speech-to-speech voice coach (Live API)

const BASE = 'https://generativelanguage.googleapis.com/v1beta'

export const geminiKey = () => Deno.env.get('GEMINI_API_KEY') ?? ''

export type Part = { text: string } | { inlineData: { mimeType: string; data: string } } | Record<string, unknown>
export interface Turn { role: 'user' | 'model'; parts: Part[] }

interface Options {
  system?: string
  json?: boolean
  temperature?: number
  maxTokens?: number
  timeoutMs?: number
  /** Gemini function declarations; the model may answer with functionCall parts. */
  tools?: unknown[]
}

function body(contents: Turn[], o: Options) {
  return JSON.stringify({
    contents,
    ...(o.system && { systemInstruction: { parts: [{ text: o.system }] } }),
    ...(o.tools?.length && { tools: [{ functionDeclarations: o.tools }] }),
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

/** Busy, rate-limited, server error or timeout: worth trying again or on the backup model. */
const retryable = (e: unknown) =>
  e instanceof GeminiError ? [429, 500, 502, 503, 504].includes(e.status) : (e as Error)?.name === 'TimeoutError'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * POSTs to Gemini, riding out short overloads: FLASH, then FLASH again after a pause, then BACKUP.
 * Each try gets `timeoutMs`; returns the first OK response (its body may still be streaming).
 */
async function request(action: string, payload: string, timeoutMs: number): Promise<Response> {
  const tries = [FLASH, FLASH, BACKUP]
  let last: unknown
  for (const [i, model] of tries.entries()) {
    if (i > 0) await sleep(i === 1 ? 1200 : 300)
    try {
      const res = await fetch(`${BASE}/models/${model}:${action}`, {
        method: 'POST',
        headers: { 'x-goog-api-key': geminiKey(), 'Content-Type': 'application/json' },
        body: payload,
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (res.ok && res.body) {
        if (i > 0) console.warn(`gemini: ok on try ${i + 1} (${model})`)
        return res
      }
      throw new GeminiError(res.status, await res.text())
    } catch (e) {
      last = e
      console.warn(`gemini: try ${i + 1} (${model}) failed:`, (e as Error)?.message?.slice(0, 200))
      if (!retryable(e)) throw e
    }
  }
  throw last
}

/** One-shot generation. Returns the model's text. */
export async function generate(contents: Turn[], o: Options = {}): Promise<string> {
  const res = await request('generateContent', body(contents, o), o.timeoutMs ?? 25000)
  const data = await res.json()
  return (data.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('')
}

/** Streaming generation (server-sent events). Yields the model's raw parts (text, functionCall) as they arrive. */
export async function* stream(contents: Turn[], o: Options = {}): AsyncGenerator<Record<string, unknown>> {
  const res = await request('streamGenerateContent?alt=sse', body(contents, o), o.timeoutMs ?? 45000)
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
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
      for (const part of chunk.candidates?.[0]?.content?.parts ?? []) yield part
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
    : retryable(e)
      ? `${what} is busy right now: Google's AI is overloaded. Please try again in a minute.`
      : `${what} is not working right now. Please try again later.`
