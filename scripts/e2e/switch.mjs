// Run with: npm run test:e2e   (add SHOTS=<folder> to save screenshots)
// Drives the built app in Chromium against the fake server.
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'
import { SESSION, startFakeServer } from './fake-server.mjs'

const API = 54399
const APP = 4199
const BASE = `http://127.0.0.1:${APP}/`
const OUT = 'node_modules/.tmp/e2e-dist'
const env = { ...process.env, VITE_SUPABASE_URL: `http://127.0.0.1:${API}`, VITE_SUPABASE_PUBLISHABLE_KEY: 'fake' }
const run = (args) =>
  new Promise((ok, no) =>
    spawn('npx', args, { env, stdio: ['ignore', 'ignore', 'inherit'] }).on('exit', (c) => (c ? no(new Error(args.join(' '))) : ok())))

let failed = 0
const check = (name, got, want = true) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      got ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`}`)
}

await run(['vite', 'build', '--outDir', OUT, '--emptyOutDir', '--logLevel', 'error'])
const api = await startFakeServer(API)
const { preview } = await import('vite')
const web = await preview({ build: { outDir: OUT }, preview: { port: APP, strictPort: true, host: '127.0.0.1' }, logLevel: 'error' })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium' })

const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } }
const CREAM = 'rgb(251, 241, 230)'
const GREENISH = 'rgb(247, 249, 246)'

/** A fresh signed-in (by default) page; every request outside this machine is refused and reported. */
async function open(hash = '', { size = 'phone', signedIn = true, theme, ...options } = {}) {
  const context = await browser.newContext({ viewport: SIZES[size], hasTouch: size === 'phone', colorScheme: 'light', ...options })
  const page = await context.newPage()
  page.problems = []
  page.on('pageerror', (e) => page.problems.push(e.message))
  page.on('console', (m) => m.type() === 'error' && page.problems.push(m.text()))
  await context.route((u) => u.hostname !== '127.0.0.1', (r) => {
    page.problems.push(`outside request: ${r.request().url()}`)
    return r.abort()
  })
  await context.addInitScript(([session, mode]) => {
    if (session) localStorage.setItem('sb-127-auth-token', JSON.stringify(session))
    if (mode) localStorage.setItem('sdsb-theme', mode)
  }, [signedIn ? SESSION : null, theme ?? null])
  api.requests.length = 0
  await page.goto(BASE + hash)
  return page
}
const toBody = (p) => p.getByRole('button', { name: 'Switch to Body' })
const toBrain = (p) => p.getByRole('button', { name: 'Switch to Brain' })
const background = (p) => p.evaluate(() => getComputedStyle(document.body).backgroundColor)
const settled = (p) => p.waitForFunction(() => !document.documentElement.dataset.flip)
const heading = (p, name) => p.getByRole('heading', { level: 1, name, exact: true })
const shot = (p, name) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${name}.png` })

try {
  for (const size of ['phone', 'desktop']) {
    const p = await open('', { size })
    await p.getByText('Water the test plant').waitFor()
    check(`${size}: opens in Brain`, [await background(p), await p.title()], [GREENISH, 'SDSB'])
    await shot(p, `${size}-brain`)
    const loads = api.requests.length
    // Record the animations the browser really runs, since the flip is over in under half a second.
    await p.evaluate(() => {
      window.ran = new Set()
      window.sawLoading = false
      new MutationObserver(() => {
        if (document.querySelector('[aria-busy="true"]')) window.sawLoading = true
      }).observe(document.body, { childList: true, subtree: true })
      const look = () => {
        for (const a of document.getAnimations()) if (a.animationName?.startsWith('flip-')) window.ran.add(a.animationName)
        requestAnimationFrame(look)
      }
      look()
    })
    await toBody(p).click()
    await heading(p, 'Home').waitFor()
    await p.waitForFunction(() => window.ran.size === 2, null, { timeout: 3000 }).catch(() => {})
    await settled(p)
    check(`${size}: the flip runs`, await p.evaluate(() => [...window.ran].sort()), ['flip-in', 'flip-out'])
    check(`${size}: no loading screen mid-flip`, await p.evaluate(() => window.sawLoading), false)
    check(`${size}: Body's address, colors and title`,
      [new URL(p.url()).hash, await background(p), await p.title()], ['#/body/home', CREAM, 'SDBT'])
    check(`${size}: browser bar is cream`, await p.locator('meta[name="theme-color"]').first().getAttribute('content'), '#fbf1e6')
    check(`${size}: no sideways scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    check(`${size}: Brain's tasks aren't on the page`, await p.getByText('Water the test plant').count(), 0)
    await shot(p, `${size}-body`)
    for (const tab of ['Training', 'Nutrition', 'Body', 'Progress']) {
      await p.getByRole('link', { name: tab, exact: true }).locator('visible=true').click()
      await heading(p, tab).waitFor()
    }
    await p.getByRole('link', { name: 'Settings' }).click()
    await heading(p, 'Body settings').waitFor()
    check(`${size}: Body settings leave out Brain's`, await p.getByText('Remind me about tasks').count(), 0)
    check(`${size}: Body asked the server for nothing`, api.requests.slice(loads), [])
    await toBrain(p).click()
    await p.getByText('Water the test plant').waitFor()
    await settled(p)
    check(`${size}: back in Brain`, [new URL(p.url()).hash, await background(p)], ['#/today', GREENISH])
    await p.getByRole('link', { name: 'Settings' }).click()
    await heading(p, 'Settings').waitFor()
    check(`${size}: Brain settings unchanged`,
      await p.getByRole('heading', { level: 2 }).allTextContents(),
      ['Appearance', 'Notifications', 'Remind me about tasks', 'History', 'Account'])
    check(`${size}: no errors`, p.problems, [])
    await p.context().close()
  }

  let p = await open()
  await toBody(p).waitFor()
  await toBody(p).focus()
  await p.keyboard.press('Enter')
  await heading(p, 'Home').waitFor()
  await settled(p)
  await toBrain(p).focus()
  await p.keyboard.press('Space')
  await p.getByText('Water the test plant').waitFor()
  check('keyboard: Enter and Space both switch', new URL(p.url()).hash, '#/today')
  await settled(p)
  await p.goBack()
  await heading(p, 'Home').waitFor()
  check('back button returns to Body', await background(p), CREAM)
  await p.goBack()
  await p.getByText('Water the test plant').waitFor()
  check('back button again returns to Brain', await background(p), GREENISH)
  await toBody(p).evaluate((b) => { b.click(); b.click(); b.click() })
  await heading(p, 'Home').waitFor()
  await settled(p)
  check('triple tap lands on one side, no errors', [new URL(p.url()).hash, p.problems], ['#/body/home', []])
  await p.context().close()

  p = await open('', { reducedMotion: 'reduce' })
  await toBody(p).waitFor()
  await p.evaluate(() => {
    window.flips = 0
    const real = document.startViewTransition.bind(document)
    document.startViewTransition = (f) => (window.flips++, real(f))
  })
  await toBody(p).click()
  await heading(p, 'Home').waitFor()
  check('reduced motion: switches with no animation', await p.evaluate(() => window.flips), 0)
  await p.context().close()

  p = await open('')
  await toBody(p).waitFor()
  await p.evaluate(() => { document.startViewTransition = undefined })
  await toBody(p).click()
  await heading(p, 'Home').waitFor()
  check('older browsers: still switches', p.problems, [])
  await p.context().close()

  p = await open('#/body/training')
  await heading(p, 'Training').waitFor()
  check('opening a Body link: no Brain data requested', api.requests.filter((r) => r.includes('/rest/')), [])
  await toBrain(p).click()
  await p.getByText('Water the test plant').waitFor()
  check('then Brain loads its data', api.requests.includes('GET /rest/v1/tasks'))
  await p.context().close()

  p = await open('#/body/home', { signedIn: false })
  await p.getByRole('button', { name: /sign in/i }).first().waitFor()
  check('signed out on a Body link: SDSB sign-in look', await background(p), GREENISH)
  await p.context().close()

  p = await open('', { theme: 'dark' })
  await toBody(p).waitFor()
  check('forced Dark: Brain', await background(p), 'rgb(15, 23, 20)')
  await toBody(p).click()
  await heading(p, 'Home').waitFor()
  await settled(p)
  check('forced Dark: Body', await background(p), 'rgb(27, 19, 16)')
  await shot(p, 'phone-body-dark')
  await p.context().close()

  p = await open('#/body/home', { theme: 'light', colorScheme: 'dark' })
  await heading(p, 'Home').waitFor()
  check('forced Light on a dark phone: Body', await background(p), CREAM)
  await p.context().close()

  // Every frame of the flip: the page behind the card must never be white.
  p = await open()
  await toBody(p).waitFor()
  await p.waitForTimeout(1800)
  const cdp = await p.context().newCDPSession(p)
  const frames = []
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    frames.push(data)
    void cdp.send('Page.screencastFrameAck', { sessionId })
  })
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })
  await toBody(p).click()
  await heading(p, 'Home').waitFor()
  await settled(p)
  await p.waitForTimeout(100)
  await cdp.send('Page.stopScreencast')
  const white = await p.evaluate(async (list) => {
    const counts = []
    for (const f of list) {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${f}`)).blob())
      const c = new OffscreenCanvas(img.width, img.height).getContext('2d')
      c.drawImage(img, 0, 0)
      const d = c.getImageData(0, 0, img.width, img.height).data
      let n = 0
      for (let i = 0; i < d.length; i += 4) if (d[i] > 253 && d[i + 1] > 253 && d[i + 2] > 253) n++
      counts.push(n / (d.length / 4))
    }
    return counts
  }, frames)
  // Brain's own cards are white, so allow what it shows at rest and no more.
  check(`no white flash in ${frames.length} frames`, frames.length > 3 && white.every((w) => w <= white[0] + 0.02))
  if (process.env.SHOTS) {
    const { writeFileSync } = await import('node:fs')
    frames.forEach((f, i) => writeFileSync(`${process.env.SHOTS}/flip-${String(i).padStart(2, '0')}.png`, Buffer.from(f, 'base64')))
  }
  await p.context().close()
} catch (err) {
  failed++
  console.error('FAIL ', err.message)
} finally {
  await browser.close()
  await web.close()
  api.close()
}
console.log(failed ? `\n${failed} FAILED` : '\nAll switch checks passed')
process.exit(failed ? 1 : 0)
