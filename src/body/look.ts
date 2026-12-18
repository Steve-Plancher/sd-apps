import { useLayoutEffect, useSyncExternalStore } from 'react'
import type { ThemeMode } from '@/hooks/use-theme'

/* Body is dark unless you ask it to follow the Appearance setting. Then light means light
   panels; the 3D body stays in the dark either way, as it only shows up there. */

const KEY = 'sdbt-follow-appearance'
const listeners = new Set<() => void>()

function read() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}
let follows = read()

export function setFollowsAppearance(on: boolean) {
  follows = on
  try {
    if (on) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
  } catch {
    /* it just won't be remembered */
  }
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  const system = window.matchMedia('(prefers-color-scheme: light)')
  listeners.add(listener)
  system.addEventListener('change', listener)
  return () => {
    listeners.delete(listener)
    system.removeEventListener('change', listener)
  }
}

export const useFollowsAppearance = () => useSyncExternalStore(subscribe, () => follows)

export function usePanels(mode: ThemeMode) {
  const systemLight = useSyncExternalStore(subscribe, () => window.matchMedia('(prefers-color-scheme: light)').matches)
  const light = useFollowsAppearance() && (mode === 'light' || (mode === 'system' && systemLight))
  useLayoutEffect(() => {
    const root = document.documentElement
    if (light) root.dataset.panels = 'light'
    return () => { delete root.dataset.panels }
  }, [light])
}
