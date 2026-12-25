// Stress test for SwasthFit's backend: many users signing in, syncing and using the AI features at once.
// It sends the same requests the app sends (src/lib/sync.ts, src/lib/ai.ts). Runs ONLY against the local stack
// from setup.sh, never the live project. Results go to tools/stress/results/.
//
//   node tools/stress/load.mjs users 1000          create test users (local only)
//   node tools/stress/load.mjs wifi 200 60         200 sign-ins + 60 new accounts at once from one computer
//   node tools/stress/load.mjs signin 50,200,500,1000
//   node tools/stress/load.mjs sync 50,100,200,400,800 30     users syncing at once, 30 s per step
//   node tools/stress/load.mjs flood 400 20         400 people acting with no pauses for 20 s (finds the ceiling)
//   node tools/stress/load.mjs ai 10,50,100,200
//   node tools/stress/load.mjs limits             one user firing 80 food photos at once (daily limit is 60)
//   node tools/stress/load.mjs bigpull 1500       one user with 1,500 meals pulls them, as the app does
//   node tools/stress/load.mjs aithrottle 15      AI provider allowing only 15 calls a minute (example value)
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'

const HERE = path.dirname(new URL(import.meta.url).pathname)
const env = Object.fromEntries(
  fs.readFileSync(path.join(HERE, '.stack/env'), 'utf8').split('\n')
    .map((l) => l.match(/^(\w+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]),
)
const API = env.API_URL, ANON = env.ANON_KEY, SERVICE = env.SERVICE_ROLE_KEY
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(API ?? '')) throw new Error(`Refusing to run against ${API}: local stack only`)

const PASSWORD = 'local-stress-only-1' // throwaway accounts on the local stack
const email = (i) => `user${i}@stress.example.com`
const TABLES = ['profiles', 'meals', 'workouts', 'sessions', 'daily_logs']
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// This Mac accepts at most 128 new connections at once on Docker's forwarded ports (kern.ipc.somaxconn), so
// opening hundreds at the same instant fails on the test machine itself. Real users come from their own phones.
// So the test sends at most MAX_SOCKETS requests at a time over reused connections; the rest wait their turn,
// and that wait counts in the measured times.
const MAX_SOCKETS = Number(process.env.MAX_SOCKETS ?? 100)
let active = 0
const waiting = []
async function limitedFetch(input, init) {
  if (active >= MAX_SOCKETS) await new Promise((r) => waiting.push(r))
  active++
  try {
    const res = await fetch(input, init)
    const body = await res.arrayBuffer() // finish with the connection before handing the slot on
    return new Response(res.status === 204 || res.status === 304 ? null : body, { status: res.status, statusText: res.statusText, headers: res.headers })
  } finally {
    active--
    waiting.shift()?.()
  }
}
const client = (key = ANON) => createClient(API, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: limitedFetch },
})
const today = () => new Date().toISOString().slice(0, 10)

/** Runs fn over items with at most `n` at a time. */
async function pool(items, n, fn) {
  const out = []
  let next = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i], i) }
  }))
  return out
}

// ---- measuring ----
class Rec {
  constructor() { this.rows = []; this.start = performance.now() }
  add(op, ms, ok, err) { this.rows.push({ op, ms, ok, err }) }
  summary() {
    const secs = (performance.now() - this.start) / 1000
    const pct = (a, p) => a.length ? Math.round(a[Math.min(a.length - 1, Math.floor(p * a.length))]) : 0
    const ops = {}
    for (const op of [...new Set(this.rows.map((r) => r.op))]) {
      const rs = this.rows.filter((r) => r.op === op)
      const ms = rs.map((r) => r.ms).sort((a, b) => a - b)
      const errs = {}
      for (const r of rs) if (!r.ok) errs[r.err] = (errs[r.err] ?? 0) + 1
      ops[op] = { n: rs.length, failed: rs.filter((r) => !r.ok).length, p50: pct(ms, 0.5), p95: pct(ms, 0.95), p99: pct(ms, 0.99), max: Math.round(ms.at(-1) ?? 0), errors: errs }
    }
    const failed = this.rows.filter((r) => !r.ok).length
    return { requests: this.rows.length, failed, failedPct: +(100 * failed / Math.max(1, this.rows.length)).toFixed(2), perSec: +(this.rows.length / secs).toFixed(1), secs: +secs.toFixed(1), ops }
  }
}
async function timed(rec, op, fn) {
  const t = performance.now()
  try {
    const r = await fn()
    const err = r?.error
    rec.add(op, performance.now() - t, !err, err ? String(err.code ?? err.status ?? err.message ?? err).slice(0, 80) : undefined)
    return r
  } catch (e) {
    rec.add(op, performance.now() - t, false, String(e?.cause?.code ?? e?.message ?? e).slice(0, 80))
    return { error: e }
  }
}

function save(name, data) {
  fs.mkdirSync(path.join(HERE, 'results'), { recursive: true })
  fs.writeFileSync(path.join(HERE, 'results', `${name}.json`), JSON.stringify(data, null, 2))
  console.log(JSON.stringify({ [name]: data }, (k, v) => (k === 'errors' && !Object.keys(v).length ? undefined : v), 1))
}

// ---- users ----
async function createUsers(n) {
  const admin = client(SERVICE)
  let made = 0, existed = 0
  await pool([...Array(n).keys()], 25, async (i) => {
    const { error } = await admin.auth.admin.createUser({ email: email(i), password: PASSWORD, email_confirm: true })
    if (!error) made++
    else if (/already|registered|exists/i.test(error.message)) existed++
    else throw error
  })
  return { made, existed }
}
async function signIn(i, rec) {
  const db = client()
  const r = rec
    ? await timed(rec, 'sign in', () => db.auth.signInWithPassword({ email: email(i), password: PASSWORD }))
    : await db.auth.signInWithPassword({ email: email(i), password: PASSWORD })
  if (r.error || !r.data?.session) return null
  return { i, db, id: r.data.user.id, token: r.data.session.access_token, n: 0, expect: { meals: new Map(), logs: new Map(), sessions: new Set() } }
}
async function signInMany(from, count) {
  const users = await pool([...Array(count).keys()].map((k) => from + k), 20, (i) => signIn(i))
  if (users.some((u) => !u)) throw new Error('some test users could not sign in; run "users" first')
  return users
}

// ---- what the app does ----
const pull = (u, rec) => timed(rec, 'pull (5 reads)', async () => {
  for (const t of TABLES) { const r = await u.db.from(t).select('data, updated_at'); if (r.error) return r }
  return {}
})
const meal = (id, name) => ({ id, date: today(), time: '08:30', type: 'breakfast', name, servingSize: '2', calories: 180, proteinG: 6, carbsG: 34, fatG: 2, fiberG: 3, source: 'manual' })
async function addMeal(u, rec) {
  const id = `m-${u.id.slice(0, 8)}-${++u.n}`, name = `Idli ${u.n}`
  const r = await timed(rec, 'save meal', () => u.db.from('meals').upsert([{ user_id: u.id, id, data: meal(id, name), updated_at: new Date().toISOString() }]))
  if (!r.error) u.expect.meals.set(id, { name, deleted: false })
}
async function deleteMeal(u, rec) {
  const live = [...u.expect.meals].filter(([, m]) => !m.deleted)
  if (!live.length) return addMeal(u, rec)
  const [id] = live[Math.floor(Math.random() * live.length)]
  const r = await timed(rec, 'delete meal', () => u.db.from('meals').upsert([{ user_id: u.id, id, data: { id, deleted: true }, updated_at: new Date().toISOString() }]))
  if (!r.error) u.expect.meals.get(id).deleted = true
}
async function saveLog(u, rec) {
  const date = today(), waterMl = 250 * Math.ceil(Math.random() * 12)
  const r = await timed(rec, 'save day log', () => u.db.from('daily_logs').upsert([{ user_id: u.id, date, data: { date, waterMl, steps: 4000, sleepHours: 7 }, updated_at: new Date().toISOString() }]))
  if (!r.error) u.expect.logs.set(date, waterMl)
}
async function saveSession(u, rec) {
  const id = `s-${u.id.slice(0, 8)}-${++u.n}`
  const data = { id, date: today(), name: 'Morning squats', durationSec: 900, calories: 80, exercises: [{ id: 'squat', sets: 3, reps: 12 }] }
  const r = await timed(rec, 'save workout', () => u.db.from('sessions').upsert([{ user_id: u.id, id, data, updated_at: new Date().toISOString() }]))
  if (!r.error) u.expect.sessions.add(id)
}
const saveProfile = (u, rec) => timed(rec, 'save profile', () => u.db.from('profiles').upsert([{ user_id: u.id, data: { name: `User ${u.i}`, weightKg: 60 + (u.n % 20), targets: { calories: 2000 } }, updated_at: new Date().toISOString() }]))

/** One person using the app: opens it (pull), then logs things every 1–3 s, sometimes re-opening it. */
async function person(u, until, rec, pause = true) {
  await sleep(Math.random() * 2000)
  await pull(u, rec)
  while (Date.now() < until) {
    if (pause) await sleep(1000 + Math.random() * 2000)
    if (Date.now() >= until) break
    const r = Math.random()
    if (r < 0.35) await addMeal(u, rec)
    else if (r < 0.40) await deleteMeal(u, rec)
    else if (r < 0.70) await saveLog(u, rec)
    else if (r < 0.80) await saveSession(u, rec)
    else if (r < 0.85) await saveProfile(u, rec)
    else await pull(u, rec)
  }
}

/** Reads all of a user's rows, page by page (the check itself must not be capped at 1,000 rows). */
async function readAll(db, table, cols) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(cols).order(table === 'daily_logs' ? 'date' : 'id').range(from, from + 999)
    if (error) throw error
    out.push(...data)
    if (data.length < 1000) return out
  }
}

/** After the load: every successful write is in the database exactly as last written, and only for its owner. */
async function verify(users) {
  const res = { users: users.length, writesChecked: 0, missingOrWrong: 0, extraRows: 0, otherUsersRows: 0 }
  await pool(users, 20, async (u) => {
    for (const [table, cols] of [['meals', 'id, user_id, data'], ['sessions', 'id, user_id'], ['daily_logs', 'date, user_id, data']]) {
      const rows = await readAll(u.db, table, cols)
      res.otherUsersRows += rows.filter((r) => r.user_id !== u.id).length
      if (table === 'meals') {
        const got = new Map(rows.map((r) => [r.id, r.data]))
        for (const [id, m] of u.expect.meals) {
          res.writesChecked++
          const d = got.get(id)
          if (!d || !!d.deleted !== m.deleted || (!m.deleted && d.name !== m.name)) res.missingOrWrong++
        }
        res.extraRows += Math.max(0, got.size - u.expect.meals.size)
      } else if (table === 'sessions') {
        const got = new Set(rows.map((r) => r.id))
        for (const id of u.expect.sessions) { res.writesChecked++; if (!got.has(id)) res.missingOrWrong++ }
        res.extraRows += Math.max(0, got.size - u.expect.sessions.size)
      } else {
        for (const [date, water] of u.expect.logs) {
          res.writesChecked++
          if (rows.find((r) => r.date === date)?.data?.waterMl !== water) res.missingOrWrong++
        }
      }
    }
  })
  return res
}

/** Tries to read, change, add and delete another user's rows. Every attempt must fail or touch nothing. */
async function crossUser(users, pairs = 25) {
  const res = { attempts: 0, succeeded: 0 }
  for (let k = 0; k < pairs; k++) {
    const a = users[k % users.length], b = users[(k * 7 + 3) % users.length]
    if (a === b) continue
    const at = new Date().toISOString()
    const tries = [
      async () => ((await a.db.from('meals').select('id').eq('user_id', b.id)).data ?? []).length > 0,
      async () => !(await a.db.from('meals').upsert([{ user_id: b.id, id: `evil-${k}`, data: {}, updated_at: at }])).error,
      async () => ((await a.db.from('meals').update({ data: { hacked: true } }).eq('user_id', b.id).select()).data ?? []).length > 0,
      async () => ((await a.db.from('daily_logs').delete().eq('user_id', b.id).select()).data ?? []).length > 0,
      async () => ((await a.db.from('profiles').select('user_id').eq('user_id', b.id)).data ?? []).length > 0,
      async () => ((await a.db.from('ai_usage').select('user_id').eq('user_id', b.id)).data ?? []).length > 0,
    ]
    for (const t of tries) { res.attempts++; if (await t()) res.succeeded++ }
  }
  return res
}

// ---- AI features (through the real Edge Functions; the AI provider is the fake server) ----
const PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(250_000) // about the size of the app's 1024 px food photo
async function callFn(u, fn, body, rec) {
  const t = performance.now()
  try {
    const res = await limitedFetch(`${API}/functions/v1/${fn}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${u.token}`, apikey: ANON, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const text = await res.text()
    rec?.add(fn, performance.now() - t, res.ok, res.ok ? undefined : `${res.status} ${text.slice(0, 60)}`)
    return res.status
  } catch (e) {
    rec?.add(fn, performance.now() - t, false, String(e?.cause?.code ?? e?.message).slice(0, 80))
    return 0
  }
}
const fake = async (p, opts) => (await fetch(`http://127.0.0.1:8787${p}`, opts)).json()

// ---- scenarios ----
const [cmd, a1, a2] = process.argv.slice(2)
const levels = (s, d) => (s ?? d).split(',').map(Number)

if (cmd === 'users') save('users', await createUsers(Number(a1 ?? 1000)))

if (cmd === 'wifi') { // everyone on one network shares one IP address: sign-ins, then new accounts
  const rec = new Rec()
  await Promise.all([...Array(Number(a1 ?? 200)).keys()].map((i) => signIn(i, rec)))
  const stamp = Date.now()
  await Promise.all([...Array(Number(a2 ?? 60)).keys()].map((k) => timed(rec, 'create account', () =>
    client().auth.signUp({ email: `new${k}-${stamp}@stress.example.com`, password: PASSWORD }))))
  save('wifi', rec.summary())
}

if (cmd === 'signin') {
  const out = {}
  for (const n of levels(a1, '50,200,500,1000')) {
    const rec = new Rec()
    await Promise.all([...Array(n).keys()].map((i) => signIn(i, rec)))
    out[n] = rec.summary()
    await sleep(2000)
  }
  save('signin', out)
}

if (cmd === 'flood') { // no pauses: everyone acts back to back, to find the most requests a second it handles
  const n = Number(a1 ?? 400), secs = Number(a2 ?? 20)
  const users = await signInMany(0, n), rec = new Rec(), until = Date.now() + secs * 1000
  await Promise.all(users.map((u) => person(u, until, rec, false)))
  const out = { people: n, maxSockets: MAX_SOCKETS, ...rec.summary() }
  out.check = await verify(users)
  save('flood', out)
}

if (cmd === 'sync') {
  const steps = levels(a1, '50,100,200,400,800'), secs = Number(a2 ?? 30)
  const all = await signInMany(0, Math.max(...steps))
  const out = {}
  for (const n of steps) {
    const users = all.slice(0, n), rec = new Rec(), until = Date.now() + secs * 1000
    await Promise.all(users.map((u) => person(u, until, rec)))
    out[n] = rec.summary()
    console.log(`${n} people: ${out[n].perSec}/s, ${out[n].failedPct}% failed`)
    await sleep(3000)
  }
  out.check = await verify(all)
  out.crossUser = await crossUser(all)
  save('sync', out)
}

if (cmd === 'ai') {
  const steps = levels(a1, '10,50,100,200')
  const all = await signInMany(0, Math.max(...steps))
  const out = {}
  for (const n of steps) {
    const rec = new Rec()
    await Promise.all(all.slice(0, n).map((u) => callFn(u, 'food-recognize', { image: PHOTO }, rec)))
    out[`food photo x${n}`] = rec.summary()
    await sleep(2000)
  }
  for (const [fn, body] of [['coach-vision', { image: PHOTO, exercise: 'Squat' }], ['live-token', {}]]) {
    const rec = new Rec()
    await Promise.all(all.slice(0, 100).map((u) => callFn(u, fn, body, rec)))
    out[`${fn} x100`] = rec.summary()
  }
  out.fakeAi = await fake('/stats')
  save('ai', out)
}

if (cmd === 'limits') { // a fresh user, 80 food photos at the same moment; the daily allowance is 60
  await createUsers(1001)
  const u = await signIn(1000)
  const codes = await Promise.all(Array.from({ length: 80 }, () => callFn(u, 'food-recognize', { image: PHOTO })))
  const count = (c) => codes.filter((x) => x === c).length
  const { data } = await u.db.from('ai_usage').select('fn, count')
  save('limits', { sent: 80, answered: count(200), refusedOverLimit: count(429), other: 80 - count(200) - count(429), countedInDb: data })
}

if (cmd === 'bigpull') { // a long-time user: many meals in the cloud, then a new phone pulls them like the app does
  const n = Number(a1 ?? 1500)
  await createUsers(1002)
  const u = await signIn(1001)
  for (let k = 0; k < n; k += 500) {
    const rows = Array.from({ length: Math.min(500, n - k) }, (_, j) => {
      const id = `old-${k + j}`
      return { user_id: u.id, id, data: meal(id, `Meal ${k + j}`), updated_at: new Date(Date.now() - (n - k - j) * 3600_000).toISOString() }
    })
    const { error } = await u.db.from('meals').upsert(rows)
    if (error) throw error
  }
  const t = performance.now()
  const { data, error } = await u.db.from('meals').select('data, updated_at') // exactly what pullWith() sends
  const ms = Math.round(performance.now() - t)
  const all = await readAll(u.db, 'meals', 'id')
  save('bigpull', { mealsInCloud: all.length, rowsTheAppReceives: data?.length, error: error?.message, ms, kb: Math.round(JSON.stringify(data).length / 1024) })
}

if (cmd === 'aithrottle') { // what users see when the shared AI key hits its per-minute limit: two waves, 5 s apart
  const rpm = Number(a1 ?? 15)
  await fake(`/config?rpm=${rpm}`, { method: 'POST' })
  const users = await signInMany(0, 50)
  const out = { providerLimitPerMinute: rpm }
  for (const wave of [1, 2]) {
    const before = await fake('/stats'), rec = new Rec()
    await Promise.all(users.map((u) => callFn(u, 'food-recognize', { image: PHOTO }, rec)))
    const after = await fake('/stats'), summary = rec.summary()
    const aiCalls = after.served + after.limited - before.served - before.limited
    out[`wave ${wave}`] = { ...summary, aiCallsMade: aiCalls, aiCallsPerRefusedPhoto: summary.failed ? +((aiCalls - (summary.requests - summary.failed)) / summary.failed).toFixed(2) : 0 }
    await sleep(5000)
  }
  await fake('/config?rpm=0', { method: 'POST' })
  save('aithrottle', out)
}
