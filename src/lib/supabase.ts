// Supabase client (synopsis 5.2). Uses only the publishable key; Row-Level Security protects every table.
import { createClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'

const url = import.meta.env?.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

// Without env values the app still works fully offline; cloud features just stay off.
export const supabase = url && key ? createClient(url, key) : null
if (!supabase) console.warn('swasthfit: Supabase env missing (copy .env.example to .env.local); cloud features disabled')

/** Current sign-in session, or null when signed out. */
export function useSession(): Session | null {
  const [session, setSession] = useState<Session | null>(null)
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  return session
}
