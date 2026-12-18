// Run with: npm run test:e2e. Opening with no signal, replacing the stored version, and reminders.
// Unlike the other tests it serves the build itself, so it can be switched off and swapped.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'
import { bodyServer, SESSION, startFakeServer } from './fake-server.mjs'

const API = 54398
const APP = 4198
const TMP = 'node_modules/.tmp/offline'
let failed = 0
const check = (name, got, want = true) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      got ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`}`)
}
const build = (out) => {
  const r = spawnSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], { stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, VITE_SUPABASE_URL: `http://127.0.0.1:${API}`, VITE_SUPABASE_PUBLISHABLE_KEY: 'fake', VITE_BODY_API_URL: `http://127.0.0.1:${API}/body/v1`, VITE_BODY_AI_URL: '' } })
  if (r.status) throw new Error('build failed')
}
// Every build carries its own time, so two builds are two versions.
build(`${TMP}/v1`)
build(`${TMP}/v2`)
// The service worker from before the app could open offline: reminders only.
const OLD_WORKER = `self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim())); self.addEventListener('push', () => {})`

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json' }
const site = { version: 'v1', down: false, slow: 0, worker: null }
const web = createServer((req, res) => {
  if (site.down) return req.socket.destroy()
  const path = new URL(req.url, 'http://x').pathname
  const answer = () => {
    if (path === '/sw.js' && site.worker) return res.writeHead(200, { 'content-type': 'text/javascript' }).end(site.worker)
    try {
      const file = readFileSync(join(TMP, site.version, path === '/' ? 'index.html' : path))
      res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/html', 'cache-control': 'no-cache' }).end(file)
    } catch { res.writeHead(404).end() }
  }
  if (path === '/' && site.slow) setTimeout(answer, site.slow)
  else answer()
})
await new Promise((r) => web.listen(APP, '127.0.0.1', r))
const api = await startFakeServer(API)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const button = (p, name) => p.getByRole('button', { name, exact: true })
const until = async (test) => { for (let i = 0; i < 100; i++) { if (await test()) return true; await new Promise((r) => setTimeout(r, 100)) } return false }
const entry = (p) => p.evaluate(() => document.querySelector('script[type="module"][src]').src.split('/').pop())
const entryOf = (v) => /assets\/(index-[^"]+\.js)/.exec(readFileSync(`${TMP}/${v}/index.html`, 'utf8'))[1]
/** The worker in charge, and whether another is waiting. */
const workers = (p) => p.evaluate(async () => {
  const r = await navigator.serviceWorker.getRegistration()
  return { active: r?.active?.state, waiting: !!r?.waiting, controlled: !!navigator.serviceWorker.controller }
})
/** The main file of the version kept for offline use. */
const stored = (p) => p.evaluate(async () => {
  for (const name of await caches.keys()) for (const { url } of await (await caches.open(name)).keys()) if (/assets\/index-.*\.js/.test(url)) return url.split('/').pop().split('?')[0]
  return null
})
async function device(session = SESSION) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light' })
  await context.addInitScript(([s, profile]) => {
    if (localStorage.getItem('seeded')) return
    localStorage.setItem('seeded', '1')
    localStorage.setItem('sb-127-auth-token', JSON.stringify(s))
    localStorage.setItem(`sdbt:${s.user.id}:profile`, JSON.stringify({ profile }))
  }, [session, { id: 'profile', updatedAt: '2026-12-01T12:00:00.000Z', dirty: true, data: { goal: 'habit', goalNote: '', weeklyTarget: 3, likelyDays: [1], likelyTime: '10:00', birthday: '1991-06-01', gender: 'male', bodyModel: 'male', heightCm: 178, weightUnit: 'lb', lengthUnit: 'in', safetyFlag: false, completedAt: '2026-12-01T12:00:00Z' } }])
  const page = await context.newPage()
  page.problems = []
  page.on('pageerror', (e) => page.problems.push(e.message))
  return page
}
const URL_ = `http://127.0.0.1:${APP}/`

let p
try {
  /* ------------------------------ no signal ------------------------------ */
  p = await device()
  await p.goto(`${URL_}#/body/training`)
  await button(p, 'Start workout').waitFor()
  check('first visit: the app is stored for offline use', await until(async () => (await stored(p)) === entryOf('v1') && (await workers(p)).controlled))
  await until(() => [...bodyServer.rows.values()].some((r) => r.kind === 'profile'))
  site.down = true
  bodyServer.down = true
  await p.close({ runBeforeUnload: false })
  p = Object.assign(await browser.contexts()[0].newPage(), { problems: [] })
  p.on('pageerror', (e) => p.problems.push(e.message))
  await p.goto(`${URL_}#/body/training`)
  await button(p, 'Start workout').click({ timeout: 8000 })
  check('no signal: the app opens and a workout starts', true)
  await button(p, 'Done').click()
  await p.getByLabel(/^Weight/).fill('90')
  await button(p, 'Done').click()
  await p.getByRole('heading', { name: 'Seated chest press' }).waitFor()
  await p.reload()
  await p.getByRole('heading', { name: 'Seated chest press' }).waitFor()
  check('no signal: a refresh keeps the logged set', [...bodyServer.rows.values()].filter((r) => r.kind === 'workout').length, 0)
  await p.goto(`${URL_}#/body/home`)
  await p.locator('canvas[data-ready=true]').waitFor({ timeout: 60000 })
  check('no signal: the 3D body draws', true)
  await p.goto(`${URL_}#/body/progress/weight`)
  await p.getByRole('heading', { level: 1 }).first().waitFor()
  await p.goto(`${URL_}#/today`)
  await button(p, 'Switch to Body').waitFor()
  check('no signal: Progress and Brain open too, with no crash', p.problems, [])
  site.down = false
  bodyServer.down = false
  await p.goto(`${URL_}#/body/training`)
  await p.reload()
  check('signal back: the workout syncs', await until(() => [...bodyServer.rows.values()].some((r) => r.kind === 'workout' && r.data.sets.length === 1)))

  /* ------------------------------ slow signal ----------------------------- */
  site.slow = 20000
  const began = Date.now()
  await p.goto(`${URL_}#/body/training`).catch(() => {})
  await p.reload()
  await p.getByRole('heading', { name: 'Seated chest press' }).waitFor()
  check('a signal that hangs: the stored copy opens within seconds', Date.now() - began < 9000)
  site.slow = 0

  /* ------------------------------ a new version ---------------------------- */
  site.version = 'v2'
  // An older page is open in one tab while a second one loads the new version.
  const older = await p.context().newPage()
  site.version = 'v1'
  await older.goto(`${URL_}#/body/training`)
  check('before the release: version 1', await entry(older), entryOf('v1'))
  site.version = 'v2'
  await p.reload()
  check('after a release: the very next opening is the new version', await entry(p), entryOf('v2'))
  check('the stored copy is replaced by the new version, and only that is kept', await until(async () => {
    const names = await p.evaluate(async () => { const all = []; for (const n of await caches.keys()) for (const { url } of await (await caches.open(n)).keys()) if (/assets\/index-.*\.js/.test(url)) all.push(url.split('/').pop().split('?')[0]); return all })
    return names.length === 1 && names[0] === entryOf('v2')
  }))
  check('nothing is left waiting', (await workers(p)).waiting, false)
  check('a page that was already open is not reloaded under you', await entry(older), entryOf('v1'))
  await older.close()
  site.down = true
  await p.reload()
  await p.getByRole('heading', { name: 'Seated chest press' }).waitFor()
  check('no signal after the update: the new version opens', await entry(p), entryOf('v2'))
  site.down = false
  await p.context().close()

  /* ------------------------ from today's app to this one ------------------- */
  bodyServer.rows.clear()
  site.version = 'v1'
  site.worker = OLD_WORKER
  p = await device()
  await p.goto(`${URL_}#/body/training`)
  await until(async () => (await workers(p)).controlled)
  site.worker = null
  await p.reload()
  check('a device with today’s reminders-only worker moves to the new one', await until(async () => (await stored(p)) === entryOf('v1') && !(await workers(p)).waiting))
  await p.context().close()

  /* ------------------- the signal drops before the app is stored ------------ */
  bodyServer.rows.clear()
  p = await device()
  await p.goto(`${URL_}#/body/training`)
  await button(p, 'Start workout').waitFor()
  await p.context().setOffline(true)
  await p.waitForTimeout(3500)
  check('signal lost in the first seconds: nothing is stored yet', (await workers(p)).controlled, false)
  await p.context().setOffline(false)
  check('and it is stored as soon as the signal returns', await until(async () => (await stored(p)) === entryOf('v1') && (await workers(p)).controlled))
  await p.context().close()

  /* ------------------------------ old sign-in ----------------------------- */
  bodyServer.rows.clear()
  const past = Math.floor(Date.now() / 1000) - 7200
  p = await device({ ...SESSION, expires_at: past })
  await p.goto(`${URL_}#/body/training`)
  await until(async () => (await stored(p)) === entryOf('v1') && (await workers(p)).controlled)
  await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), ['sb-127-auth-token', { ...SESSION, expires_at: past }])
  const context = p.context()
  site.down = true
  await context.setOffline(true)
  await p.reload().catch(() => {})
  await button(p, 'Start workout').waitFor({ timeout: 8000 })
  check('no signal and an expired sign-in: your own saved data still opens', true)
  await context.setOffline(false)
  site.down = false

  await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), ['sb-127-auth-token', { ...SESSION, expires_at: past }])
  bodyServer.dead = true
  site.down = true
  await p.reload().catch(() => {})
  await button(p, 'Start workout').waitFor({ timeout: 9000 })
  check('Wi-Fi with no internet and an expired sign-in: opens within seconds too', true)
  bodyServer.dead = false
  site.down = false

  /* ------------------------------- reminders ------------------------------ */
  bodyServer.rows.clear()
  await context.close()
  p = await device()
  await p.context().grantPermissions(['notifications'], { origin: URL_.slice(0, -1) })
  await p.goto(`${URL_}#/body/training`)
  await until(async () => (await workers(p)).controlled)
  const cdp = await p.context().newCDPSession(p)
  let registrationId
  cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
    registrationId = registrations.find((r) => !r.isDeleted && r.scopeURL === URL_)?.registrationId ?? registrationId
  })
  await cdp.send('ServiceWorker.enable')
  await until(() => registrationId !== undefined)
  await cdp.send('ServiceWorker.deliverPushMessage', { origin: URL_.slice(0, -1), registrationId, data: JSON.stringify({ title: 'Gym day', body: 'Your workout is ready.', url: '/#/body/training', tag: 'sdbt-morning' }) })
  const shown = () => p.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => [n.title, n.body, n.tag, n.data.url]))
  await until(async () => (await shown()).length)
  check('a reminder still arrives, with its link', await shown(), [['Gym day', 'Your workout is ready.', 'sdbt-morning', '/#/body/training']])
  await p.context().close()
} catch (e) {
  failed++
  console.error('FAIL ', e.message.split('\n').slice(0, 4).join(' | '))
  console.error('      on screen:', await p.evaluate(async () => JSON.stringify({
    at: location.href, online: navigator.onLine, controlled: !!navigator.serviceWorker?.controller, text: document.body.innerText.slice(0, 200),
    busy: !!document.querySelector('[aria-busy]'), session: localStorage.getItem('sb-127-auth-token')?.length, caches: await caches.keys(),
  })).catch((x) => x.message.split('\n')[0]), p.problems)
}
await browser.close()
web.close()
api.close()
console.log(failed ? `\n${failed} FAILED` : '\nAll offline checks passed')
process.exit(failed ? 1 : 0)
