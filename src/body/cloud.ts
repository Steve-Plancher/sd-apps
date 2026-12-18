import { useLayoutEffect } from 'react'
import { bodyApiUrl, bodyRequest } from '@/body/sync'
import type { Workout } from '@/body/types'
import { useAuth } from '@/hooks/use-auth'

let current: { userId: string; token: string | undefined } | undefined
const listeners = new Set<() => void>()

/** Use the app's shared sign-in state. The Body API has its own data client. */
export function CloudSession({ userId }: { userId: string }) {
  const session = useAuth()
  const token = session?.user.id === userId ? session.access_token : undefined
  const ready = session !== undefined
  useLayoutEffect(() => {
    if (ready) current = { userId, token }
    for (const update of listeners) update()
    return () => { current = undefined }
  }, [userId, token, ready])
  return null
}

export async function getToken(userId?: string, signal?: AbortSignal): Promise<string> {
  if (!current && signal) {
    signal.throwIfAborted()
    await new Promise<void>((resolve, reject) => {
      const done = () => {
        listeners.delete(ready)
        signal.removeEventListener('abort', aborted)
      }
      const ready = () => { if (current) { done(); resolve() } }
      const aborted = () => { done(); reject(signal.reason) }
      listeners.add(ready)
      signal.addEventListener('abort', aborted, { once: true })
    })
  }
  if (!current?.token || (userId && current.userId !== userId)) throw new Error('Sign in again to continue.')
  return current.token
}

function call<T>(path: string, init: RequestInit = {}, userId = current?.userId): Promise<T> {
  if (!bodyApiUrl) return Promise.reject(new Error('Body sync is unavailable.'))
  return bodyRequest<T>(`${bodyApiUrl}/${path}`, getToken, init, fetch, userId)
}
const rpc = <T,>(name: string, body: object, userId?: string) =>
  call<T>(`rpc/${name}`, { method: 'POST', body: JSON.stringify(body) }, userId)
const upsert = (table: string, body: object) =>
  call(table, { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(body) })

export type Share = { owner_id: string; viewer_id: string; owner_name: string }
export const sharing = {
  list: () => call<Share[]>('shares?select=owner_id,viewer_id,owner_name'),
  createCode: (name: string) => rpc<string>('create_share_code', { p_name: name }),
  accept: (code: string, name: string) => rpc<string>('accept_share_code', { p_code: code, p_name: name }),
  stop: (other: string) => rpc<null>('stop_sharing', { p_other: other }),
  workouts: (owner: string) => rpc<{ id: string; workout: Omit<Workout, 'feel'> }[]>('shared_workouts', { p_owner: owner }),
}

export type ReminderSettings = { timezone: string; morning: boolean; before: boolean; review: boolean; tape: boolean }
const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
export const canPush = () => !!VAPID && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function pushManager() {
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration?.active) throw new Error('Notifications are getting ready. Try again shortly.')
  return registration.pushManager
}
const thisDevice = async () => (await pushManager()).getSubscription()
const keyBytes = (key: string) => {
  const b64 = (key + '='.repeat((4 - (key.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}
export const reminders = {
  get: async () => (await call<ReminderSettings[]>('reminder_settings?select=timezone,morning,before,review,tape'))[0] ?? null,
  save: (s: ReminderSettings) => upsert('reminder_settings', s),
  onHere: async () => {
    const userId = current?.userId
    const registration = canPush() ? await navigator.serviceWorker.getRegistration() : undefined
    const sub = registration?.active ? await registration.pushManager.getSubscription() : null
    return !!sub && (await call<unknown[]>(`push_subscriptions?select=endpoint&endpoint=eq.${encodeURIComponent(sub.endpoint)}`, {}, userId)).length > 0
  },
  /** Must run from a tap, because the browser asks for permission. */
  enable: async () => {
    const userId = current?.userId
    if (!userId) throw new Error('Sign in again to continue.')
    if ((await Notification.requestPermission()) !== 'granted') return false
    const manager = await pushManager()
    const sub = (await manager.getSubscription()) ?? (await manager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID!) }))
    const { keys } = sub.toJSON()
    if (!keys?.p256dh || !keys.auth) throw new Error('The device could not create notification keys.')
    await rpc('register_push_device', { p_endpoint: sub.endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth }, userId)
    return true
  },
  /** Forgets this device for Body only. The browser subscription stays, because Brain may use it. */
  disable: async () => {
    const userId = current?.userId
    if (!userId) throw new Error('Sign in again to continue.')
    const sub = await thisDevice()
    if (sub) await call(`push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, { method: 'DELETE' }, userId)
  },
}

/** Detach with the shared sign-in even when the Body workspace is closed. */
export function detachBodyPush(endpoint: string, token: string, signal: AbortSignal) {
  if (!bodyApiUrl) return
  return bodyRequest(
    `${bodyApiUrl}/push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`,
    async () => token,
    { method: 'DELETE', signal },
  )
}
