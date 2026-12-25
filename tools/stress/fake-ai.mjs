// Fake AI provider for the local stress test. Answers like Gemini and NVIDIA would, after a realistic delay,
// so the Edge Functions do all their real work without using any quota. Run: node tools/stress/fake-ai.mjs
//   FAKE_DELAY_MS  average answer time (default 1500, varies ±50%)
//   FAKE_RPM       if set, answers "429 too many requests" past this many calls a minute, like one shared
//                  free-tier key would (an example value; check your real limits in Google AI Studio)
import http from 'node:http'

const DELAY = Number(process.env.FAKE_DELAY_MS ?? 1500)
let rpm = Number(process.env.FAKE_RPM ?? 0)
let recent = []
const stats = { served: 0, limited: 0 }
const answer = JSON.stringify({
  cue: 'Keep your back straight and knees behind your toes',
  name: 'Idli with sambar', servingSize: '2 idli', calories: 180, proteinG: 6, carbsG: 34, fatG: 2, fiberG: 3,
  confidence: 0.8, notes: 'Fake answer for load testing.',
})
const send = (res, status, body, type = 'application/json') => {
  res.writeHead(status, { 'content-type': type })
  res.end(typeof body === 'string' ? body : JSON.stringify(body))
}

http.createServer(async (req, res) => {
  for await (const _ of req); // read the whole request, as a real server would
  if (req.method === 'GET' && req.url === '/stats') return send(res, 200, { ...stats, rpm })
  if (req.method === 'POST' && req.url.startsWith('/config')) {
    rpm = Number(new URL(req.url, 'http://x').searchParams.get('rpm') ?? 0)
    recent = []
    return send(res, 200, { rpm })
  }
  const now = Date.now()
  recent = recent.filter((t) => now - t < 60_000)
  if (rpm && recent.length >= rpm) {
    stats.limited++
    return send(res, 429, { error: { code: 429, message: 'Resource has been exhausted (fake limit)', status: 'RESOURCE_EXHAUSTED' } })
  }
  recent.push(now)
  await new Promise((r) => setTimeout(r, DELAY * (0.5 + Math.random())))
  stats.served++
  const url = req.url
  if (url.includes('auth_tokens')) return send(res, 200, { name: `auth_tokens/fake-${now}-${stats.served}` })
  if (url.startsWith('/nvidia')) return send(res, 200, { choices: [{ message: { content: answer } }] })
  const reply = { candidates: [{ content: { role: 'model', parts: [{ text: answer }] }, finishReason: 'STOP' }] }
  if (url.includes('streamGenerateContent')) return send(res, 200, `data: ${JSON.stringify(reply)}\n\n`, 'text/event-stream')
  return send(res, 200, reply)
}).listen(8787, '0.0.0.0', () => console.log(`fake AI on :8787 (delay ~${DELAY} ms${rpm ? `, ${rpm}/min limit` : ''})`))
