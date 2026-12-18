import { detachBrainPush } from '@/lib/push'
import { storedSession, supabase } from '@/lib/supabase'

/** Give reminder cleanup a single deadline so it can finish even offline. */
export async function leaveDevice(
  registration: () => Promise<ServiceWorkerRegistration | undefined>,
  detach: (endpoint: string, signal: AbortSignal) => Promise<unknown>,
  endSession: () => Promise<void>,
  wait = 3000,
) {
  const controller = new AbortController()
  const { signal } = controller
  let timeout: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<void>((resolve) => {
    timeout = setTimeout(() => { resolve(); controller.abort() }, wait)
  })
  const within = <T,>(work: Promise<T>) => Promise.race([work, deadline])
  try {
    const worker = await within(registration())
    if (worker) {
      const sub = await within(Promise.resolve().then(() => worker.pushManager?.getSubscription()).catch(() => null))
      if (sub && !signal.aborted) {
        await within(Promise.resolve().then(() => detach(sub.endpoint, signal)).catch(() => {}))
      }
      await within(Promise.allSettled([
        (async () => { await sub?.unsubscribe() })(),
        (async () => {
          for (const notice of await worker.getNotifications()) notice.close()
        })(),
      ]))
    }
  } catch {
    /* A browser without a registration can still sign out. */
  } finally {
    clearTimeout(timeout)
    await endSession()
  }
}

let signingOut: Promise<void> | undefined

export function signOut() {
  if (!signingOut) {
    const session = storedSession()
    signingOut = leaveDevice(
      () => navigator.serviceWorker?.getRegistration() ?? Promise.resolve(undefined),
      async (endpoint, signal) => {
        if (!session || navigator.onLine === false) return
        await Promise.allSettled([
          detachBrainPush(endpoint, session.user.id, signal),
          import('@/body/cloud').then(({ detachBodyPush }) => detachBodyPush(endpoint, session.access_token, signal)),
        ])
      },
      async () => { await supabase.auth.signOut() },
    ).finally(() => { signingOut = undefined })
  }
  return signingOut
}
