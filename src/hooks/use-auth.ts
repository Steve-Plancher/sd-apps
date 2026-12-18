import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { storedSession, supabase } from '@/lib/supabase'

/** `undefined` while the stored session is still being read. */
export function useAuth() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    // With no connection an expired sign-in can't be renewed, so open with the stored one.
    if (!navigator.onLine) setSession(storedSession() ?? undefined)
    // Connected to something that doesn't answer: renewing retries for half a minute. Open meanwhile.
    const slow = setTimeout(() => setSession((now) => now === undefined ? storedSession() ?? undefined : now), 3000)
    void supabase.auth.getSession().then(({ data, error }) =>
      setSession(data.session ?? (error && isAuthRetryableFetchError(error) ? storedSession() : null)))
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      // getSession above already answers this one, and knows why when there's no session.
      if (event !== 'INITIAL_SESSION') setSession(next)
    })
    return () => {
      clearTimeout(slow)
      data.subscription.unsubscribe()
    }
  }, [])

  return session
}
