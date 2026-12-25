// Runs the app's REAL sync code (src/lib/sync.ts) against the local stack, as phones of one long-time user whose
// meals are already in the cloud (made by `load.mjs bigpull`). Local stack only.
//   node --experimental-strip-types --no-warnings tools/stress/realsync.ts
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const mem = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) },
  window: { dispatchEvent: () => true, addEventListener: () => {}, setTimeout, clearTimeout },
  CustomEvent: class {},
})
console.warn = () => {} // sync.ts warns that the browser env vars are missing; not relevant here
const store = await import('../../src/lib/store.ts')
const { pullWith, pushWith } = await import('../../src/lib/sync.ts')

const HERE = path.dirname(new URL(import.meta.url).pathname)
const env = Object.fromEntries(fs.readFileSync(path.join(HERE, '.stack/env'), 'utf8').split('\n')
  .map((l) => l.match(/^(\w+)="?(.*?)"?$/)).filter((m): m is RegExpMatchArray => !!m).map((m) => [m[1], m[2]]))
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(env.API_URL ?? '')) throw new Error('local stack only')
// Counts what sync downloads from the database's REST API.
let downloaded = 0
const counting: typeof fetch = async (input, init) => {
  const res = await fetch(input, init)
  if (String(input instanceof Request ? input.url : input).includes('/rest/v1/')) {
    const body = await res.arrayBuffer()
    downloaded += body.byteLength
    return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers })
  }
  return res
}
const db = createClient(env.API_URL, env.ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: counting } })
const { data: auth, error } = await db.auth.signInWithPassword({ email: 'user1001@stress.example.com', password: 'local-stress-only-1' })
if (error || !auth.user) throw new Error('run "node tools/stress/load.mjs bigpull" first')
const uid = auth.user.id

// Every meal really in the cloud, read page by page.
const cloud: { id: string; data: Record<string, unknown>; updated_at: string }[] = []
for (let from = 0; ; from += 1000) {
  const { data } = await db.from('meals').select('id, data, updated_at').order('id').range(from, from + 999)
  cloud.push(...(data ?? []))
  if ((data ?? []).length < 1000) break
}

// 1. A new phone signs in and pulls.
mem.clear()
await pullWith(db as never)
const newPhone = store.get('meals').length

// 2. An old phone that already has every meal, fully synced, opens the app again.
mem.clear()
store.setQuiet('meals', cloud.map((r) => r.data) as never)
const m = store.meta()
m.owner = uid
m.stamps.meals = Object.fromEntries(cloud.map((r) => [r.id, Date.parse(r.updated_at)]))
m.dirty.meals = []
store.saveMeta(m)
// Opens are two minutes apart (the app re-checks the cloud at most once a minute anyway).
const realNow = Date.now
let later = 0
Date.now = () => realNow() + later
const reuploads: number[] = [], kbPerOpen: number[] = []
for (let open = 0; open < 4; open++) {
  if (open === 3) { // before the last open, another phone saves one new meal
    const id = `other-${realNow()}`
    await db.from('meals').upsert([{ user_id: uid, id, data: { id, date: '2026-12-26', time: '09:00', type: 'breakfast', name: 'Upma', servingSize: '1 bowl', calories: 250, proteinG: 6, carbsG: 40, fatG: 7, fiberG: 3, source: 'manual' }, updated_at: new Date(realNow()).toISOString() }])
  }
  downloaded = 0
  await pullWith(db as never)
  kbPerOpen.push(Math.round(downloaded / 102.4) / 10)
  reuploads.push(store.meta().dirty.meals?.length ?? 0)
  await pushWith(db as never, uid, 'meals')
  later += 120_000
}
Date.now = realNow
const lastOpenGotNewMeal = store.get('meals').some((x) => x.id.startsWith('other-'))

const result = { mealsInCloud: cloud.length, newPhoneGets: newPhone, oldPhoneReuploadsEachOpen: reuploads, oldPhoneKbDownloadedEachOpen: kbPerOpen, lastOpenGotNewMeal }
console.log(JSON.stringify(result, null, 1))
fs.mkdirSync(path.join(HERE, 'results'), { recursive: true })
fs.writeFileSync(path.join(HERE, 'results', process.env.OUT ?? 'realsync.json'), JSON.stringify(result, null, 2))
