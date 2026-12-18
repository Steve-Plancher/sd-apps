/** The icon for the browser tab and the Home Screen. index.html applies the saved choice before anything else. */
export type AppIcon = 'light' | 'dark'

const KEY = 'sdsb-app-icon'
const FILES: Record<AppIcon, Record<string, string>> = {
  light: { icon: '/favicon.svg', 'apple-touch-icon': '/apple-touch-icon.png', manifest: '/manifest.webmanifest' },
  dark: { icon: '/favicon-dark.svg', 'apple-touch-icon': '/apple-touch-icon-dark.png', manifest: '/manifest-dark.webmanifest' },
}

export function savedAppIcon(): AppIcon {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function setAppIcon(icon: AppIcon) {
  for (const [rel, href] of Object.entries(FILES[icon])) document.querySelector(`link[rel="${rel}"]`)?.setAttribute('href', href)
  try {
    if (icon === 'light') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, icon)
  } catch {
    /* it just won't be remembered */
  }
}
