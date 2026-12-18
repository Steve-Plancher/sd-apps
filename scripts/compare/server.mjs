// Serves one production build together with a made-up backend, on one address.
//   node scripts/compare/server.mjs <name> <dist folder> <port>
// It reuses the test suite's fake server, so no live service is involved. Two more guards:
//   - the page may only connect to this same address (Content-Security-Policy);
//   - the sign-in is added to index.html here, as it is sent. Neither app contains a way
//     around signing in, so a normal build can't have one.
import { createServer, request } from 'node:http'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { gzipSync } from 'node:zlib'
import { bodyServer, SESSION, startFakeServer } from '../e2e/fake-server.mjs'
import { sampleRecords } from './sample-data.mjs'

const [name, dist, port] = process.argv.slice(2)
const API = Number(port) + 1000
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json' }
const SQUEEZE = new Set(['.html', '.js', '.css', '.svg', '.ttf', '.webmanifest'])

let seq = 0
for (const row of sampleRecords()) bodyServer.rows.set(`${row.kind}/${row.id}`, { ...row, seq: --seq + 1000 })
await startFakeServer(API)

// Good for a year, so a comparison can't run into a renewal.
const session = { ...SESSION, expires_in: 31536000, expires_at: Math.floor(Date.now() / 1000) + 31536000 }
const signIn = `<script>
      // Added by the comparison server only: a made-up account, and nothing else.
      (() => { const key = 'sb-' + location.hostname.split('.')[0] + '-auth-token'
        if (!localStorage.getItem(key)) localStorage.setItem(key, ${JSON.stringify(JSON.stringify(session))}) })()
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
  const file = join(dist, path === '/' ? 'index.html' : path)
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
