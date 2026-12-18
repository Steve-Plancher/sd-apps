import { useEffect, useState } from 'react'
import { workspaceOf } from '@/lib/workspace'

/** Body's hash routes: #/body/home /training /nutrition /body /progress /settings, plus an optional id */
export const BODY_TABS = ['home', 'training', 'nutrition', 'body', 'progress', 'settings'] as const
export type BodyTab = (typeof BODY_TABS)[number]
/** `id` is whatever follows the tab, e.g. a workout in #/body/progress/<id>. */
export type BodyRoute = { tab: BodyTab; id?: string }

export function parseBodyRoute(hash: string): BodyRoute {
  const [, , name, id] = hash.replace(/^#/, '').split('/')
  const tab = BODY_TABS.find((t) => t === name)
  if (!tab) return { tab: 'home' }
  try {
    return id ? { tab, id: decodeURIComponent(id) } : { tab }
  } catch {
    return { tab }
  }
}

export const bodyHref = Object.fromEntries(BODY_TABS.map((t) => [t, `#/body/${t}`])) as Record<BodyTab, string>
export const bodyHrefTo = (tab: BodyTab, id: string) => `#/body/${tab}/${encodeURIComponent(id)}`

export function useBodyRoute(): BodyRoute {
  const [route, setRoute] = useState(() => parseBodyRoute(window.location.hash))
  useEffect(() => {
    const onChange = () => {
      if (workspaceOf(window.location.hash) !== 'body') return
      setRoute(parseBodyRoute(window.location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
