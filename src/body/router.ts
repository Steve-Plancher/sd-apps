import { useEffect, useState } from 'react'
import { workspaceOf } from '@/lib/workspace'

/** Body's hash routes: #/body/home /training /nutrition /body /progress /settings */
export const BODY_TABS = ['home', 'training', 'nutrition', 'body', 'progress', 'settings'] as const
export type BodyTab = (typeof BODY_TABS)[number]
export type BodyRoute = { tab: BodyTab }

export function parseBodyRoute(hash: string): BodyRoute {
  const tab = hash.replace(/^#/, '').split('/')[2]
  return { tab: BODY_TABS.find((t) => t === tab) ?? 'home' }
}

export const bodyHref = Object.fromEntries(BODY_TABS.map((t) => [t, `#/body/${t}`])) as Record<BodyTab, string>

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
