import { useSyncExternalStore } from 'react'
import { showAppIcon } from '@/lib/app-icon'

/** The two sides of the app. The address decides which one is showing. */
export type Workspace = 'brain' | 'body'

/** Body addresses start with #/body; everything else is Brain. */
export const workspaceOf = (hash: string): Workspace => (/^#\/body(\/|$)/.test(hash) ? 'body' : 'brain')

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export const useWorkspace = (): Workspace => useSyncExternalStore(subscribe, () => workspaceOf(window.location.hash))

/** Browser bar colours, matching --surface-0 in index.css. */
const BAR: Record<Workspace, { light: string; dark: string }> = {
  brain: { light: '#f7f9f6', dark: '#040706' },
  body: { light: '#f5f6f9', dark: '#040507' },
}

/** Dress the page for one side: palette, icon and title. */
export function applyWorkspace(workspace: Workspace) {
  const root = document.documentElement
  if (workspace === 'body') root.dataset.workspace = 'body'
  else delete root.dataset.workspace
  document.title = workspace === 'body' ? 'SDBT' : 'SDSB'
  document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', document.title)
  showAppIcon(workspace)
}

/** The bar follows the look you chose, whatever the phone itself is set to. */
export function dressBrowser(workspace: Workspace, dark: boolean) {
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) meta.content = BAR[workspace][dark ? 'dark' : 'light']
}
