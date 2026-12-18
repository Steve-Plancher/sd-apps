import type { Workspace } from '@/lib/workspace'

/** The icon for the browser tab and the Home Screen. Each app has its own, in light and dark. */
export type AppIcon = 'light' | 'dark'

/** The script in index.html reads the same keys, and puts the same files in place before anything else. */
const KEYS: Record<Workspace, string> = { brain: 'sdsb-app-icon', body: 'sdbt-app-icon' }
const NAMES: Record<Workspace, string> = { brain: 'sdsb', body: 'sdbt' }

export function savedAppIcon(workspace: Workspace): AppIcon {
  try {
    return localStorage.getItem(KEYS[workspace]) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export const iconPicture = (workspace: Workspace, icon: AppIcon) => `/brand/${NAMES[workspace]}-${icon}-192.png`

/** Point the page at an app's icon. The manifest gives the Home Screen its name and first screen too. */
export function showAppIcon(workspace: Workspace, icon = savedAppIcon(workspace)) {
  const name = `${NAMES[workspace]}-${icon}`
  for (const [rel, href] of [['icon', `/brand/${name}.svg`], ['apple-touch-icon', `/brand/${name}-180.png`], ['manifest', `/${name}.webmanifest`]]) {
    const link = document.querySelector(`link[rel="${rel}"]`)
    if (link?.getAttribute('href') !== href) link?.setAttribute('href', href)
  }
}

export function setAppIcon(workspace: Workspace, icon: AppIcon) {
  showAppIcon(workspace, icon)
  try {
    localStorage.setItem(KEYS[workspace], icon)
  } catch { /* it just won't be remembered */ }
}
