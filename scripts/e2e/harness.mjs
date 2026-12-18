// Builds the app against the fake server and opens it in Chromium. Shared by every browser test.
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { brainServer } from './fake-brain.mjs'
import { SESSION, startFakeServer } from './fake-server.mjs'

const API = 54399
const APP = 4199
const BASE = `http://127.0.0.1:${APP}/`
const OUT = 'node_modules/.tmp/e2e-dist'
const env = { ...process.env, VITE_SUPABASE_URL: `http://127.0.0.1:${API}`, VITE_SUPABASE_PUBLISHABLE_KEY: 'fake',
  // Always set, so a real address in .env.local can never reach a test.
  VITE_BODY_API_URL: process.env.E2E_SYNC ? `http://127.0.0.1:${API}/body/v1` : '', VITE_BODY_AI_URL: '' }
const run = (args) =>
  new Promise((ok, no) =>
    spawn('npx', args, { env, stdio: ['ignore', 'ignore', 'inherit'] }).on('exit', (c) => (c ? no(new Error(args.join(' '))) : ok())))

let failed = 0
export const fail = (message) => {
  failed++
  console.error('FAIL ', message)
}
export const check = (name, got, want = true) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      got ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`}`)
}

await run(['vite', 'build', '--outDir', OUT, '--emptyOutDir', '--logLevel', 'error'])
export const api = await startFakeServer(API)
const { preview } = await import('vite')
// The live site's own headers, so a rule that would break the app breaks a test first.
const headers = Object.fromEntries(JSON.parse(readFileSync('vercel.json', 'utf8')).headers[0].headers.map(({ key, value }) =>
  [key, value.replace('https://sdsb-db.steveplancher.com', `http://127.0.0.1:${API}`)]))
const web = await preview({ build: { outDir: OUT }, preview: { headers, port: APP, strictPort: true, host: '127.0.0.1' }, logLevel: 'error' })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})

export const PROFILE = {
  goal: 'habit', goalNote: '', weeklyTarget: 3, likelyDays: [1, 3, 6], likelyTime: '10:00', birthday: '1991-06-01', gender: 'male', bodyModel: 'male',
  heightCm: 178, weightUnit: 'lb', lengthUnit: 'in', safetyFlag: false, completedAt: '2026-12-01T12:00:00Z',
}
const store = (kind) => `sdbt:${SESSION.user.id}:${kind}`
/** Stored records of one kind, newest data as the app saved it. */
export const saved = (page, kind) =>
  page.evaluate(([name, kind]) => new Promise((ok, no) => {
    const open = indexedDB.open(name)
    open.onerror = () => no(open.error)
    open.onsuccess = () => {
      const db = open.result
      const all = db.transaction('records').objectStore('records').getAll()
      all.onerror = () => no(all.error)
      all.onsuccess = () => { db.close(); ok(all.result.filter((r) => r.kind === kind && !r.deleted).map((r) => r.data)) }
    }
  }), [`sdbt:${SESSION.user.id}`, kind])

const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } }
/** Body is always dark, unless it's asked to follow the theme. */
export const BODY_DARK = 'rgb(4, 5, 7)'
export const GREENISH = 'rgb(247, 249, 246)'
export const BRAIN_DARK = 'rgb(4, 7, 6)'
export { brainServer }

/** `records` go into localStorage, where the older version kept them, so every test starts with the copy. */
/** A fresh signed-in (by default) page; every request outside this machine is refused and reported. */
export async function open(hash = '', { size = 'phone', signedIn = true, setup = true, records = {}, theme, brain, seen = '999.0.0', ...options } = {}) {
  brainServer.reset(brain)
  const context = await browser.newContext({ viewport: SIZES[size], hasTouch: size === 'phone', colorScheme: 'light', ...options })
  const page = await context.newPage()
  page.problems = []
  page.on('pageerror', (e) => page.problems.push(e.message))
  page.on('console', (m) => m.type() === 'error' && page.problems.push(m.text()))
  await context.route((u) => u.hostname !== '127.0.0.1', (r) => {
    page.problems.push(`outside request: ${r.request().url()}`)
    return r.abort()
  })
  const all = { ...(setup ? { profile: { profile: PROFILE } } : {}), ...records }
  const seed = Object.entries(all).map(([kind, rows]) => [store(kind), JSON.stringify(Object.fromEntries(
    Object.entries(rows).map(([id, data]) => [id, { id, updatedAt: '2026-12-01T12:00:00.000Z', dirty: true, data }])))])
  await context.addInitScript(([session, mode, rows, seen]) => {
    // Only once: a refresh must find what the app itself saved.
    if (localStorage.getItem('e2e-seeded')) return
    localStorage.setItem('e2e-seeded', '1')
    for (const [k, v] of rows) localStorage.setItem(k, v)
    if (session) localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
    if (mode) localStorage.setItem('sdsb-theme', mode)
    // The What's new window has its own tests; everywhere else it has been seen.
    if (seen) for (const app of ['sdsb', 'sdbt']) localStorage.setItem(`${app}-seen-version`, seen)
  }, [signedIn ? SESSION : null, theme ?? null, seed, seen])
  api.requests.length = 0
  await page.goto(BASE + hash)
  return page
}
export const heading = (p, name) => p.getByRole('heading', { level: 1, name, exact: true })
export const shot = async (p, name) => {
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true })
}
export async function finish(name) {
  await browser.close()
  await web.close()
  api.close()
  console.log(failed ? `\n${failed} FAILED` : `\nAll ${name} checks passed`)
  process.exit(failed ? 1 : 0)
}
