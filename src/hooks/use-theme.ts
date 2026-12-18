import { useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { dressBrowser, type Workspace } from '@/lib/workspace'

export type ThemeMode = 'system' | 'light' | 'dark'

/** Each app remembers its own look on this device. The script in index.html reads the same keys. */
const KEYS: Record<Workspace, string> = { brain: 'sdsb-theme', body: 'sdbt-theme' }
/** Until you choose: SDSB follows the phone, and SDBT is dark, where the 3D body looks best. */
const FIRST: Record<Workspace, ThemeMode> = { brain: 'system', body: 'dark' }

function saved(workspace: Workspace): ThemeMode {
  try {
    const mode = localStorage.getItem(KEYS[workspace])
    if (mode === 'system' || mode === 'light' || mode === 'dark') return mode
    // Before v1.5, Body could be told to follow SDSB's look.
    if (workspace === 'body' && localStorage.getItem('sdbt-follow-appearance') === '1') return saved('brain')
  } catch { /* private mode */ }
  return FIRST[workspace]
}

const light = () => window.matchMedia('(prefers-color-scheme: light)')
const subscribe = (listener: () => void) => {
  const query = light()
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

/** The look of the app that's showing. Choosing one never changes the other. */
export function useTheme(workspace: Workspace) {
  const [modes, setModes] = useState(() => ({ brain: saved('brain'), body: saved('body') }))
  const systemLight = useSyncExternalStore(subscribe, () => light().matches)
  const mode = modes[workspace]
  const dark = mode === 'dark' || (mode === 'system' && !systemLight)

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    dressBrowser(workspace, dark)
  }, [workspace, dark])

  const setMode = (next: ThemeMode) => {
    setModes((all) => ({ ...all, [workspace]: next }))
    try {
      localStorage.setItem(KEYS[workspace], next)
    } catch { /* it just won't be remembered */ }
  }
  return { mode, setMode }
}
