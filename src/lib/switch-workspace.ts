import { workspaceOf, type Workspace } from '@/lib/workspace'

const HOME: Record<Workspace, string> = { brain: '#/today', body: '#/body/home' }

/** Body is its own chunk. Fetching it before the flip means there's never a blank card. */
export const loadBody = () =>
  import('@/body/body-workspace').then(async (module) => {
    // Its saved data too: IndexedDB can only be read asynchronously.
    if (account) await module.prepareBody(account)
    body = module.default
    return module
  })

let account: string | undefined
/** Whose data to have ready. Set as soon as someone is signed in. */
export const setBodyAccount = (userId: string) => {
  account = userId
}

let body: typeof import('@/body/body-workspace').default | undefined

/** Body's component if it has been fetched. Rendering it directly skips lazy()'s loading screen. */
export const loadedBody = () => body

/** Change the address and wait until the other side has rendered. */
const go = (to: Workspace) =>
  new Promise<void>((resolve) => {
    if (workspaceOf(window.location.hash) === to) return resolve()
    // React's listeners run first; a timer (not a frame, which is paused mid-transition) lets it commit.
    window.addEventListener('hashchange', () => setTimeout(resolve, 0), { once: true })
    window.location.hash = HOME[to]
  })

let switching = false
/** A tap while the card is still turning: done as soon as it has landed, not thrown away. */
let wanted: Workspace | null = null

/** Flip the whole app to the other side. Instant with reduced motion or in older browsers. */
export async function switchWorkspace(to: Workspace) {
  if (switching) {
    wanted = to
    return
  }
  switching = true
  const root = document.documentElement
  try {
    if (to === 'body') {
      try {
        await loadBody()
      } catch {
        // A new version may have replaced the file while the app was open: load it fresh.
        if (navigator.onLine) {
          window.location.hash = HOME.body
          window.location.reload()
        }
        return
      }
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (still || !document.startViewTransition) {
      await go(to)
      return
    }
    root.dataset.flip = to
    await document.startViewTransition(() => go(to)).finished
  } finally {
    delete root.dataset.flip
    switching = false
    const next = wanted
    wanted = null
    if (next && next !== workspaceOf(window.location.hash)) void switchWorkspace(next)
  }
}
