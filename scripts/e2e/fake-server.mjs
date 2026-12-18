// A stand-in for Supabase with made-up data, so tests never touch the live database.
import { createServer } from 'node:http'

const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'test@example.com', aud: 'authenticated', role: 'authenticated' }
const TASKS = [
  { id: 1, title: 'Water the test plant', notes: '', done: false, priority: 'none', due_date: null, due_time: null,
    repeat_every: null, repeat_unit: null, created_at: '2026-12-01T12:00:00Z', completed_at: null, sort_order: 0 },
]
const HABITS = [
  { id: 1, name: 'Test habit', color: 'brand', target_per_week: 7, archived: false, created_at: '2026-12-01T12:00:00Z', sort_order: 0 },
]
const SETTINGS = { reminder_offsets: [60], default_due_time: '09:00:00', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const expires_at = Math.floor(Date.now() / 1000) + 86400
export const SESSION = {
  access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER.id, role: 'authenticated', exp: expires_at })}.c2ln`,
  refresh_token: 'fake', token_type: 'bearer', expires_in: 86400, expires_at, user: USER,
}

export function startFakeServer(port) {
  const requests = []
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname
    res.setHeader('access-control-allow-origin', '*')
    res.setHeader('access-control-allow-headers', '*')
    res.setHeader('access-control-allow-methods', '*')
    if (req.method === 'OPTIONS') return res.writeHead(204).end()
    requests.push(`${req.method} ${path}`)
    const table = path.replace('/rest/v1/', '')
    const body =
      table === 'tasks' ? TASKS : table === 'habits' ? HABITS : table === 'user_settings' ? SETTINGS
      : path === '/auth/v1/user' ? USER : []
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify(body))
  })
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r({ requests, close: () => server.close() })))
}
