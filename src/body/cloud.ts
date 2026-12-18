import { bodyApiUrl } from '@/body/sync'
import type { Workout } from '@/body/types'
import { supabase } from '@/lib/supabase'

/** The shared sign-in is the only thing Body takes from Brain's side. */
export async function getToken(): Promise<string> {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new Error('Sign in again to continue.')
  return data.session.access_token
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${bodyApiUrl}/${path}`, {
    ...init, headers: { authorization: `Bearer ${await getToken()}`, 'content-type': 'application/json', ...init.headers },
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { message?: string } | null)?.message ?? 'The server didn’t answer.')
  const text = await res.text()
  return (text ? JSON.parse(text) : null) as T
}
const rpc = <T,>(name: string, body: object) => call<T>(`rpc/${name}`, { method: 'POST', body: JSON.stringify(body) })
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

const thisDevice = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription()
const keyBytes = (key: string) => {
  const b64 = (key + '='.repeat((4 - (key.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}
export const reminders = {
  get: async () => (await call<ReminderSettings[]>('reminder_settings?select=timezone,morning,before,review,tape'))[0] ?? null,
  save: (s: ReminderSettings) => upsert('reminder_settings', s),
  onHere: async () => {
    const sub = canPush() ? await thisDevice() : null
    return !!sub && (await call<unknown[]>(`push_subscriptions?select=endpoint&endpoint=eq.${encodeURIComponent(sub.endpoint)}`)).length > 0
  },
  /** Must run from a tap, because the browser asks for permission. */
  enable: async () => {
    if ((await Notification.requestPermission()) !== 'granted') return false
    const sub = (await thisDevice()) ?? (await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID!) }))
    const { keys } = sub.toJSON()
    await upsert('push_subscriptions', { endpoint: sub.endpoint, p256dh: keys?.p256dh, auth: keys?.auth })
    return true
  },
  /** Forgets this device for Body only. The browser subscription stays, because Brain may use it. */
  disable: async () => {
    const sub = await thisDevice()
    if (sub) await call(`push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, { method: 'DELETE' })
  },
}
