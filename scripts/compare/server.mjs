// Serves one production build together with a made-up backend, on one address.
//   node scripts/compare/server.mjs <name> <dist folder> <port>
// It reuses the test suite's fake server, so no live service is involved. Two more guards:
//   - the page may only connect to this same address (Content-Security-Policy);
//   - the sign-in is added to index.html here, as it is sent. Neither app contains a way
//     around signing in, so a normal build can't have one.
import { createServer, request } from 'node:http'
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { brainServer } from '../e2e/fake-brain.mjs'
import { sampleBrain } from './sample-brain.mjs'
import { bodyServer, SESSION, startFakeServer } from '../e2e/fake-server.mjs'

const { sampleRecords } = await import(process.env.SMALL_DATA ? './small-data.mjs' : './sample-data.mjs')

const [name, dist, port] = process.argv.slice(2)
const API = Number(port) + 1000
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json' }
const SQUEEZE = new Set(['.html', '.js', '.css', '.svg', '.ttf', '.webmanifest'])

// PERSON=trinity signs in as a partner instead, with the first person's workouts shared with them.
const trinity = process.env.PERSON === 'trinity' ? await import('./sample-trinity.mjs') : null
const ALEX = '00000000-0000-4000-8000-000000000182'
let seq = 0
for (const row of trinity ? trinity.trinityRecords() : sampleRecords()) bodyServer.rows.set(`${row.kind}/${row.id}`, { ...row, seq: --seq + 1000 })
if (!process.env.SMALL_DATA) brainServer.reset(trinity ? trinity.trinityBrain() : sampleBrain())
await startFakeServer(API)

// The made-up person has an account of their own, so data from an earlier comparison can't mix in.
// Good for a year, so a comparison can't run into a renewal.
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const user = { ...SESSION.user, ...(trinity ? { id: '00000000-0000-4000-8000-000000000201', email: 'trinity@example.com' } : { id: ALEX, email: 'alex@example.com' }) }
if (trinity) {
  bodyServer.shares = [{ owner_id: ALEX, viewer_id: user.id, owner_name: 'Steve' }, { owner_id: user.id, viewer_id: ALEX, owner_name: 'Trinity' }]
  // Like the real server: finished workouts only, without how they felt.
  bodyServer.shared = sampleRecords().filter((r) => r.kind === 'workout' && r.data.finishedAt)
    .map(({ id, data: { feel: _feel, ...workout } }) => ({ id, workout })).sort((a, b) => b.workout.date.localeCompare(a.workout.date)).slice(0, 30)
}
const expires_at = Math.floor(Date.now() / 1000) + 31536000
const session = { ...SESSION, user, expires_in: 31536000, expires_at,
  access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, role: 'authenticated', exp: expires_at })}.c2ln` }
const PHOTOS = fileURLToPath(new URL('./photos/', import.meta.url))
const photos = !trinity && existsSync(PHOTOS) ? readdirSync(PHOTOS).sort() : []
const signIn = `<script>
      // Added by the comparison server only: a made-up account, and its made-up photos.
      (() => { const key = 'sb-' + location.hostname.split('.')[0] + '-auth-token', id = '${user.id}'
        if (!(localStorage.getItem(key) || '').includes(id)) localStorage.setItem(key, ${JSON.stringify(JSON.stringify(session))})
        for (const app of ['sdsb', 'sdbt']) localStorage.getItem(app + '-seen-version') ?? localStorage.setItem(app + '-seen-version', '999.0.0')
        const seeded = 'made-up-photos', files = ${JSON.stringify(photos)}
        if (!files.length || localStorage.getItem(seeded)) return
        const wait = setInterval(async () => {
          // Only once the app has made its own database, so this can't get in its way.
          if (!(await indexedDB.databases()).some((d) => d.name === 'sdbt:' + id && d.version >= 20)) return
          clearInterval(wait)
          const rows = await Promise.all(files.map(async (f) => ({ id: f, date: new Date(Date.now() - parseInt(f.split('-')[1]) * 864e5).toLocaleDateString('en-CA'),
            addedAt: new Date().toISOString(), image: await (await fetch('/made-up-photos/' + f)).blob() })))
          const open = indexedDB.open('sdbt:' + id)
          open.onsuccess = () => { const t = open.result.transaction('photos', 'readwrite')
            for (const row of rows) t.objectStore('photos').put(row)
            t.oncomplete = () => { open.result.close(); localStorage.setItem(seeded, '1') } }
        }, 500) })()
    </script>
    <script type="module"`
const index = readFileSync(join(dist, 'index.html'), 'utf8').replace('<script type="module"', signIn)
const squeezed = new Map()

const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x')
  if (/^\/(auth|rest|body|functions)\/v1\//.test(pathname)) {
    const pass = request({ host: '127.0.0.1', port: API, path: req.url, method: req.method, headers: req.headers }, (back) => {
      res.writeHead(back.statusCode, back.headers)
      back.pipe(res)
    })
    pass.on('error', () => res.writeHead(502).end())
    return req.pipe(pass)
  }
  const path = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '')
  const file = path.startsWith('/made-up-photos/') ? join(PHOTOS, path.slice(16)) : join(dist, path === '/' ? 'index.html' : path)
  const type = extname(file)
  const headers = {
    'content-type': TYPES[type] ?? 'application/octet-stream',
    'content-security-policy': "connect-src 'self' blob: data:",
    'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate',
  }
  if (!existsSync(file) || !statSync(file).isFile()) return res.writeHead(404, { 'content-type': 'text/plain' }).end('not found')
  if (SQUEEZE.has(type)) {
    if (!squeezed.has(file)) squeezed.set(file, gzipSync(type === '.html' ? index : readFileSync(file)))
    return res.writeHead(200, { ...headers, 'content-encoding': 'gzip' }).end(squeezed.get(file))
  }
  // Safari asks for video in pieces.
  const { size } = statSync(file)
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
  if (range) {
    const start = range[1] ? Number(range[1]) : size - Number(range[2])
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    res.writeHead(206, { ...headers, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 })
    return createReadStream(file, { start, end }).pipe(res)
  }
  res.writeHead(200, { ...headers, 'accept-ranges': 'bytes', 'content-length': size })
  createReadStream(file).pipe(res)
})
server.listen(Number(port), '127.0.0.1', () => console.log(`${name.padEnd(4)} http://localhost:${port}/#/body/home`))
