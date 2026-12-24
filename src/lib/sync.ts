// Cloud sync (synopsis 5.3): the browser store stays the primary copy. After sign-in we merge the cloud copy in,
// then mirror every local change up to Supabase. RLS limits each user to their own rows.
import { supabase } from './supabase'
import { get, set, type Data } from './store'

type Key = keyof Data
const LISTS = { meals: 'meals', workouts: 'workouts', sessions: 'sessions' } as const
const KEYS: Key[] = ['profile', 'meals', 'workouts', 'sessions', 'logs']

let userId: string | null = null
const timers = new Map<Key, number>()

/** Start syncing. Call once at app start. */
export function startSync() {
  if (!supabase) return
  supabase.auth.onAuthStateChange((event, session) => {
    const was = userId
    userId = session?.user.id ?? null
    if (userId && userId !== was && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
      pull().then(() => KEYS.forEach(push)).catch((e) => console.error('swasthfit sync: pull failed', e))
    }
  })
  window.addEventListener('swasthfit:change', (e) => {
    const key = (e as CustomEvent<Key>).detail
    if (!userId) return
    clearTimeout(timers.get(key))
    timers.set(key, window.setTimeout(() => push(key), 1500)) // batch quick edits into one upload
  })
}

/** Bring in cloud rows this device does not have yet (local copy wins on conflicts). */
async function pull() {
  const db = supabase!
  const profile = await db.from('profiles').select('data').maybeSingle()
  if (profile.error) throw profile.error
  if ((!get('profile') || get('profile')?.incomplete) && profile.data) set('profile', profile.data.data)

  for (const key of Object.keys(LISTS) as (keyof typeof LISTS)[]) {
    const { data, error } = await db.from(LISTS[key]).select('data')
    if (error) throw error
    const local = get(key) as { id: string }[]
    const have = new Set(local.map((x) => x.id))
    const extra = data.map((r) => r.data).filter((x: { id: string }) => !have.has(x.id))
    if (extra.length) set(key, [...local, ...extra] as never)
  }

  const logs = await db.from('daily_logs').select('data')
  if (logs.error) throw logs.error
  const local = get('logs')
  const dates = new Set(local.map((l) => l.date))
  const extra = logs.data.map((r) => r.data).filter((l) => !dates.has(l.date))
  if (extra.length) set('logs', [...local, ...extra])
}

/** Make the cloud copy of one key match this device. */
async function push(key: Key) {
  const db = supabase!
  const uid = userId
  if (!uid) return
  const now = new Date().toISOString()
  try {
    if (key === 'profile') {
      const profile = get('profile')
      if (profile) check(await db.from('profiles').upsert({ user_id: uid, data: profile, updated_at: now }))
      return
    }
    // shortcut: last device to push wins; a row deleted on one device can come back from another device's copy.
    const [table, col] = key === 'logs' ? ['daily_logs', 'date'] : [LISTS[key], 'id']
    const items = get(key) as unknown as Record<string, string>[] // logs are keyed by date, lists by id
    const rows = items.map((x) => ({ user_id: uid, [col]: x[col], data: x, updated_at: now }))
    if (rows.length) check(await db.from(table).upsert(rows))
    const keep = items.map((x) => `"${x[col]}"`).join(',')
    const del = db.from(table).delete().eq('user_id', uid)
    check(await (rows.length ? del.not(col, 'in', `(${keep})`) : del))
  } catch (e) {
    console.error(`swasthfit sync: push ${key} failed`, e)
  }
}

function check(res: { error: unknown }) {
  if (res.error) throw res.error
}
