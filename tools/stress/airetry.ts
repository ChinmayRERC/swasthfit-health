// How many AI calls a food photo costs when the shared AI keys are rate limited (429), with the provider faked.
// No Docker or network needed. Run: deno run --allow-env tools/stress/airetry.ts
import { generate, friendly, imagePart } from '../../supabase/functions/_shared/gemini.ts'
import { visionJson } from '../../supabase/functions/_shared/nvidia.ts'

let mode: 'limited' | 'overloaded' | 'ok' = 'limited'
const calls: string[] = []
globalThis.fetch = (async (input: string | URL | Request) => {
  const url = String(input instanceof Request ? input.url : input)
  const who = url.includes('nvidia') ? 'nvidia' : url.match(/models\/([^:]+)/)?.[1] ?? url
  calls.push(who)
  if (mode === 'limited') {
    return who === 'nvidia'
      ? new Response('{"error":"rate limited"}', { status: 429, headers: { 'retry-after': '20' } })
      : new Response('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","details":[{"retryDelay":"20s"}]}}', { status: 429 })
  }
  if (mode === 'overloaded' && who !== 'nvidia') return new Response('{"error":{"code":503}}', { status: 503 })
  const text = '{"name":"Idli"}'
  return new Response(who === 'nvidia' ? JSON.stringify({ choices: [{ message: { content: text } }] }) : JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 })
}) as typeof fetch

/** The same steps food-recognize takes: NVIDIA first, Gemini if that fails. */
async function photo(): Promise<{ calls: string[]; ms: number; answer: string }> {
  calls.length = 0
  const t = Date.now()
  let answer: string
  try {
    try { answer = await visionJson({ system: 's', prompt: 'p', image: 'aGk=' }) } catch {
      answer = await generate([{ role: 'user', parts: [{ text: 'p' }, imagePart('aGk=')] }], { json: true })
    }
  } catch (e) { answer = friendly(e, 'Food recognition') }
  return { calls: [...calls], ms: Date.now() - t, answer }
}

const realNow = Date.now
let later = 0
Date.now = () => realNow() + later

const out: Record<string, unknown> = {}
out['1. first photo while the keys are rate limited'] = await photo()
out['2. next photo a few seconds later'] = await photo()
later += 25_000 // the 20 s rest is over
mode = 'ok'
out['3. 25 s later, the limit has passed'] = await photo()
mode = 'overloaded' // Google busy (503), not rate limited: the retries for short overloads are kept
calls.length = 0
const t4 = Date.now()
const gemini4 = await generate([{ role: 'user', parts: [{ text: 'p' }] }]).catch((e) => friendly(e, 'Food recognition'))
out['4. Google overloaded (503), Gemini alone'] = { calls: [...calls], ms: Date.now() - t4, answer: gemini4 }
console.log(JSON.stringify(out, null, 1))
