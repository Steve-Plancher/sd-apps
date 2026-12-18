// SDBT reminders over Web Push. NOT DEPLOYED YET: see supabase/body/README.md.
//   POST + x-cron-secret (pg_cron, every five minutes)
// It reads only Body's database, through Body's own API.
import webpush from 'npm:web-push@3.6.7'
import { deliverPush, pushEndpoint } from '../_shared/push.ts'
import { dueReminders, reminderReadSince, type Person, type Settings } from './logic.ts'

const env = (name: string) => {
  const v = Deno.env.get(name)
  if (!v) throw new Error(`${name} is not set`)
  return v
}
const API = env('BODY_API_INTERNAL_URL').replace(/\/$/, '')
const SECRET = env('BODY_CRON_SECRET')
webpush.setVapidDetails('https://sdsb.vercel.app', env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}/${path}`, {
    signal: AbortSignal.timeout(20_000), ...init, headers: { authorization: `Bearer ${env('SUPABASE_SERVICE_ROLE_KEY')}`, 'content-type': 'application/json', ...init.headers },
  })
  if (!res.ok) throw new Error(`body api ${res.status}`)
  return (res.status === 204 ? null : await res.json()) as T
}

type RecordRow =
  | { kind: 'profile'; data: NonNullable<Person['profile']> }
  | { kind: 'workout'; data: Person['workouts'][number] }
  | { kind: 'reading'; data: Person['readings'][number] }
type Device = { endpoint: string; p256dh: string; auth: string }
type User = Settings & { user_id: string }

async function list<T>(path: string): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const page = await api<T[]>(`${path}&offset=${rows.length}&limit=500`)
    if (!page.length) return rows
    rows.push(...page)
  }
}

async function deviceKey(endpoint: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function remind(user: User, now: Date) {
  if (!user.morning && !user.before && !user.review && !user.tape) return 0
  const owner = `user_id=eq.${user.user_id}`
  const stored = await list<Device>(`push_subscriptions?select=endpoint,p256dh,auth&${owner}&order=endpoint`)
  const devices = stored.flatMap((device) => {
    const url = pushEndpoint(device.endpoint)
    return url ? [{ ...device, url }] : []
  })
  if (!devices.length) return 0
  const since = reminderReadSince(now, user.timezone)
  const mine = `records?select=kind,data&${owner}&deleted=is.false`
  const [profiles, records, deviceKeys] = await Promise.all([
    api<RecordRow[]>(`${mine}&kind=eq.profile&order=updated_at.desc,id&limit=1`),
    list<RecordRow>(`${mine}&kind=in.(workout,reading)&data->>date=gte.${since}&order=kind,id`),
    Promise.all(devices.map((device) => deviceKey(device.endpoint))),
  ])
  const profile = profiles[0]
  const person: Person = {
    settings: user, profile: profile?.kind === 'profile' ? profile.data : null,
    workouts: records.flatMap((row) => row.kind === 'workout' ? [row.data] : []),
    readings: records.flatMap((row) => row.kind === 'reading' ? [row.data] : []),
  }

  let sent = 0
  for (const reminder of dueReminders(person, now)) {
    const { key, title, body, url } = reminder
    const payload = JSON.stringify({ title, body, url, tag: `sdbt-${key.split(':')[0]}` })
    for (const [i, device] of devices.entries()) {
      const claim = `${key}:${deviceKeys[i]}`
      const claimed = await api<unknown[]>('reminder_log?on_conflict=user_id,key', {
        method: 'POST', headers: { prefer: 'resolution=ignore-duplicates,return=representation' },
        body: JSON.stringify({ user_id: user.user_id, key: claim }),
      })
      if (!claimed.length) continue
      let status: number | undefined
      try {
        const request = webpush.generateRequestDetails({ endpoint: device.url.href, keys: { p256dh: device.p256dh, auth: device.auth } },
          payload, { TTL: 900 })
        status = await deliverPush(device.url, request)
      } catch { /* A failed send releases the claim so the next run can retry. */ }
      if (status !== undefined && status >= 200 && status < 300) {
        sent++
      } else if (status === 404 || status === 410) {
        await api(`push_subscriptions?${owner}&endpoint=eq.${encodeURIComponent(device.endpoint)}`, { method: 'DELETE' })
      } else {
        await api(`reminder_log?${owner}&key=eq.${encodeURIComponent(claim)}`, { method: 'DELETE' })
        console.error('push failed', status)
      }
    }
  }
  return sent
}

Deno.serve(async (req) => {
  if (req.method !== 'POST' || req.headers.get('x-cron-secret') !== SECRET) return new Response('forbidden', { status: 403 })
  const now = new Date()
  let sent = 0
  let failed = 0
  for (const user of await list<User>('reminder_settings?select=*&order=user_id')) {
    // One person's bad data must not stop the other's reminders.
    try {
      sent += await remind(user, now)
    } catch (err) {
      failed++
      console.error('reminders failed', (err as Error).message)
    }
  }
  return Response.json({ sent, failed })
})
