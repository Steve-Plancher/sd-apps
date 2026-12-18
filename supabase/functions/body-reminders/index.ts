// SDBT reminders over Web Push. NOT DEPLOYED YET: see supabase/body/README.md.
//   POST + x-cron-secret (pg_cron, every five minutes)
// It reads only Body's database, through Body's own API.
import webpush from 'npm:web-push@3.6.7'
import { dueReminders, type Person, type Settings } from './logic.ts'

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
    ...init, headers: { authorization: `Bearer ${env('SUPABASE_SERVICE_ROLE_KEY')}`, 'content-type': 'application/json', ...init.headers },
  })
  if (!res.ok) throw new Error(`body api ${res.status}`)
  return (res.status === 204 ? null : await res.json()) as T
}

type RecordRow = { kind: string; data: never }
type Device = { endpoint: string; p256dh: string; auth: string }

async function remind(user: Settings & { user_id: string }, now: Date) {
  const since = new Date(now.getTime() - 40 * 86400000).toISOString().slice(0, 10)
  const mine = `user_id=eq.${user.user_id}&deleted=is.false`
  const rows = [
    ...await api<RecordRow[]>(`records?select=kind,data&${mine}&kind=eq.profile`),
    ...await api<RecordRow[]>(`records?select=kind,data&${mine}&kind=in.(workout,reading)&data->>date=gte.${since}`),
  ]
  const of = (kind: string) => rows.filter((r) => r.kind === kind).map((r) => r.data)
  const person: Person = { settings: user, profile: of('profile')[0] ?? null, workouts: of('workout'), readings: of('reading') }

  let sent = 0
  for (const r of dueReminders(person, now)) {
    // Claim it first, so overlapping runs can't send it twice.
    const claimed = await api<unknown[]>('reminder_log?on_conflict=user_id,key', {
      method: 'POST', headers: { prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify({ user_id: user.user_id, key: r.key }),
    })
    if (!claimed.length) continue
    for (const d of await api<Device[]>(`push_subscriptions?select=endpoint,p256dh,auth&user_id=eq.${user.user_id}`)) {
      try {
        await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
          JSON.stringify({ title: r.title, body: r.body, url: r.url, tag: `sdbt-${r.key.split(':')[0]}` }), { TTL: 3600 })
        sent++
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          await api(`push_subscriptions?endpoint=eq.${encodeURIComponent(d.endpoint)}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } })
        } else console.error('push failed', status)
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
  for (const user of await api<(Settings & { user_id: string })[]>('reminder_settings?select=*')) {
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
