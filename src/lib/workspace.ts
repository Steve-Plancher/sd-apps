import { useSyncExternalStore } from 'react'

/** The two sides of the app. The address decides which one is showing. */
export type Workspace = 'brain' | 'body'

/** Body addresses start with #/body; everything else is Brain. */
export const workspaceOf = (hash: string): Workspace => (/^#\/body(\/|$)/.test(hash) ? 'body' : 'brain')

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export const useWorkspace = (): Workspace => useSyncExternalStore(subscribe, () => workspaceOf(window.location.hash))

/** Browser bar colours, matching --surface-0 in index.css (and Brain's tags in index.html). */
const BAR: Record<Workspace, { light: string; dark: string }> = {
  brain: { light: '#f7f9f6', dark: '#0f1714' },
  // Body is dark in both themes.
  body: { light: '#040507', dark: '#040507' },
}

/** Dress the page for one side: palette, browser bar and tab title. */
export function applyWorkspace(workspace: Workspace) {
  const root = document.documentElement
  if (workspace === 'body') root.dataset.workspace = 'body'
  else delete root.dataset.workspace
  document.title = workspace === 'body' ? 'SDBT' : 'SDSB'
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = BAR[workspace][meta.media.includes('dark') ? 'dark' : 'light']
  }
}
