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

/** Body's API, as simple as it can be: newest edit wins, one account. */
const bodyRows = new Map()
let seq = 0
/** `down` refuses Body's requests. `dead` never answers anything, like Wi-Fi with no internet. */
export const bodyServer = { rows: bodyRows, down: false, dead: false }
async function bodyApi(req, url, res) {
  if (bodyServer.down) return res.writeHead(503).end()
  if (!/^Bearer .+/.test(req.headers.authorization ?? '')) return res.writeHead(401).end()
  res.setHeader('content-type', 'application/json')
  if (url.pathname.endsWith('/rpc/sync_records')) {
    let raw = ''
    for await (const part of req) raw += part
    const sent = JSON.parse(raw).p_rows
    for (const r of sent) {
      const k = `${r.kind}/${r.id}`
      if (!bodyRows.has(k) || bodyRows.get(k).updated_at < r.updated_at) bodyRows.set(k, { ...r, seq: ++seq })
    }
    return res.end(JSON.stringify(sent.map((r) => bodyRows.get(`${r.kind}/${r.id}`))))
  }
  if (url.pathname.endsWith('/records')) {
    const after = Number(url.searchParams.get('seq')?.replace('gt.', '') ?? 0)
    return res.end(JSON.stringify([...bodyRows.values()].filter((r) => r.seq > after).sort((a, b) => a.seq - b.seq)))
  }
  res.end('[]')
}

export function startFakeServer(port) {
  const requests = []
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://x')
    const path = url.pathname
    res.setHeader('access-control-allow-origin', '*')
    res.setHeader('access-control-allow-headers', '*')
    res.setHeader('access-control-allow-methods', '*')
    if (req.method === 'OPTIONS') return res.writeHead(204).end()
    requests.push(`${req.method} ${path}`)
    if (bodyServer.dead) return
    if (path.startsWith('/body/v1/')) return void bodyApi(req, url, res)
    const table = path.replace('/rest/v1/', '')
    const body =
      table === 'tasks' ? TASKS : table === 'habits' ? HABITS : table === 'user_settings' ? SETTINGS
      : path === '/auth/v1/user' ? USER : path === '/auth/v1/token' ? SESSION : []
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify(body))
  })
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r({ requests, close: () => server.close() })))
}
