import { useEffect, useState } from 'react'
import { storedSession } from '@/lib/supabase'
import { newsSince, type News, type UpdateApp } from '@/lib/updates'
import { APP_VERSION, UPDATES } from '@/lib/version'

const KEYS: Record<UpdateApp, string> = { brain: 'sdsb-seen-version', body: 'sdbt-seen-version' }
const HOME: Record<UpdateApp, RegExp> = { brain: /^(#\/?|#\/today\/?)?$/, body: /^#\/body(\/home)?\/?$/ }

/** Signed in before this page opened: someone who already uses the app, not someone arriving. */
const returning = storedSession() !== null

function read(app: UpdateApp) {
  try { return localStorage.getItem(KEYS[app]) } catch { return APP_VERSION }
}
function save(app: UpdateApp) {
  try { localStorage.setItem(KEYS[app], APP_VERSION) } catch { /* Storage is blocked, so nothing is shown either. */ }
}

/**
 * News to show once after an update. It waits for a home screen, so it never lands on top of a
 * workout or a task opened from a reminder; then it shows the next time the app opens.
 * `who` is 'new' for someone who hasn't set this app up, and 'wait' until that's known.
 */
export function useWhatsNew(app: UpdateApp, who: 'wait' | 'new' | 'ready') {
  const [news, setNews] = useState<News | null>(null)
  useEffect(() => {
    if (who === 'wait') return
    // The tour covers a new person. Both apps are marked, or the other one would count them as returning.
    if (!returning) for (const each of ['brain', 'body'] as const) if (read(each) === null) save(each)
    if (who === 'new') return save(app)
    const found = newsSince(UPDATES, app, read(app))
    if (!found) return save(app)
    const timer = setTimeout(() => {
      if (HOME[app].test(window.location.hash) && !document.querySelector('dialog[open]')) setNews(found)
    }, 700)
    return () => clearTimeout(timer)
  }, [app, who])
  return { news, dismiss: () => { save(app); setNews(null) } }
}
