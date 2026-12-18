import { useLayoutEffect, useRef, useState } from 'react'
import { showAppIcon } from '@/lib/app-icon'
import { isWelcomeHash, readEmailLink, type EmailLink } from '@/lib/email-code'

/** The two sides of the app. The address decides which one is showing. */
export type Workspace = 'brain' | 'body'

/** Welcome links sit before either workspace. */
export function workspaceOf(hash: string): Workspace | 'welcome' {
  if (isWelcomeHash(hash)) return 'welcome'
  return /^#\/body(\/|$)/.test(hash) ? 'body' : 'brain'
}

type AppAddress = { workspace: Workspace } | { workspace: 'welcome'; link: EmailLink; visit: number }

// Scrub an incoming welcome address before the auth client reads URL parameters.
let incoming: { hash: string; link: EmailLink } | undefined
if (typeof window !== 'undefined' && isWelcomeHash(window.location.hash)) {
  const link = readEmailLink(window.location, window.history)
  incoming = { hash: window.location.hash, link }
}

export function useAppAddress() {
  const [address, setAddress] = useState<AppAddress>()
  const lastHash = useRef<string>(undefined)
  const visit = useRef(0)

  useLayoutEffect(() => {
    function read() {
      const { hash } = window.location
      if (hash === lastHash.current) return
      const workspace = workspaceOf(hash)
      if (workspace === 'welcome') {
        const link = incoming?.hash === hash ? incoming.link : readEmailLink(window.location, window.history)
        setAddress({ workspace, link, visit: ++visit.current })
      } else {
        setAddress((current) => current?.workspace === workspace ? current : { workspace })
      }
      incoming = undefined
      // Remember the scrubbed address so Strict Mode's second setup keeps the link in memory.
      lastHash.current = window.location.hash
    }

    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])

  return address
}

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
