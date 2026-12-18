// A stand-in for Supabase with made-up data, so tests never touch the live database.
import { createServer } from 'node:http'
import { brainApi } from './fake-brain.mjs'

const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'test@example.com', aud: 'authenticated', role: 'authenticated' }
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
export const bodyServer = { rows: bodyRows, down: false, dead: false, shares: [], shared: [] }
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
  if (url.pathname.endsWith('/shares')) return res.end(JSON.stringify(bodyServer.shares))
  if (url.pathname.endsWith('/rpc/shared_workouts')) return res.end(JSON.stringify(bodyServer.shared))
  if (url.pathname.endsWith('/rpc/stop_sharing')) bodyServer.shares = []
  res.end('[]')
}

const usedCodes = new Set()
/** Passwords that were saved, oldest first. */
export const passwords = []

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
    const answer = async () => {
      // Codes from emails: "good-…" works once, anything else has run out.
      if (path === '/auth/v1/verify') {
        let raw = ''
        for await (const part of req) raw += part
        const { token_hash: code } = JSON.parse(raw)
        res.setHeader('content-type', 'application/json')
        if (!code?.startsWith('good-') || usedCodes.has(code)) return res.writeHead(403).end(JSON.stringify({ code: 403, error_code: 'otp_expired', msg: 'Email link is invalid or has expired' }))
        usedCodes.add(code)
        return res.end(JSON.stringify({ ...SESSION, user: { ...USER, user_metadata: { name: 'Alex' } } }))
      }
      if (path === '/auth/v1/user' && req.method === 'PUT') {
        let raw = ''
        for await (const part of req) raw += part
        passwords.push(JSON.parse(raw).password)
      }
      if (path.startsWith('/rest/v1/') && await brainApi(req, url, res)) return
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(path === '/auth/v1/user' ? USER : path === '/auth/v1/token' ? SESSION : path.startsWith('/functions/v1/') ? { sent: 1 } : []))
    }
    void answer()
  })
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r({ requests, close: () => server.close() })))
}
