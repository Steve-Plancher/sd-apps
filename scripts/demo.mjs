// Makes docs/images/demo.webp: a short clip of both apps, drawn frame by frame on a stopped clock,
// so it is smooth however slow this computer is. Build first, as in scripts/pictures.mjs.
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { launch } from './compare/shared.mjs'

const TMP = 'node_modules/.tmp/demo', STEP = 50
rmSync(TMP, { recursive: true, force: true })
mkdirSync(TMP, { recursive: true })
const server = spawn('node', ['scripts/compare/server.mjs', 'DEMO', 'node_modules/.tmp/shots', '4132'], { stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((ok) => server.stdout.once('data', ok))
const browser = await launch()
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: 'dark', serviceWorkers: 'block' })
const page = await context.newPage()
await page.clock.install()
let n = 0
const run = async (ms) => { for (let t = 0; t < ms; t += STEP) await page.clock.runFor(STEP) }
const film = async (ms, each) => {
  for (let t = 0; t < ms; t += STEP) {
    await each?.(t / ms)
    await page.clock.runFor(STEP)
    await page.screenshot({ path: `${TMP}/${String(n++).padStart(4, '0')}.png` })
  }
}
const ready = async () => { for (let i = 0; i < 200 && !await page.locator('canvas[data-ready=true]').count(); i++) { await page.clock.runFor(100); await page.waitForTimeout(100) } }
const tap = async (locator) => { await locator.evaluate((el) => el.click()) }
const ease = (t) => t * t * (3 - 2 * t)

await page.goto('http://localhost:4132/#/today')
await ready()
await run(3500)
await film(900)
for (const name of ['Stretch', 'Plan tomorrow', 'No phone in bed']) {
  await tap(page.getByRole('button', { name: `Tick ${name} for today` }))
  await film(name === 'No phone in bed' ? 2200 : 650)
}
await page.evaluate(() => { document.startViewTransition = undefined })
await tap(page.getByRole('button', { name: 'Switch to Body' }))
await ready()
await run(1600)
await film(1200)
await page.evaluate(() => { location.hash = '#/body/training' })
await run(300)
await tap(page.getByRole('button', { name: 'Start workout' }))
await page.waitForTimeout(400)
await run(900)
await tap(page.getByRole('button', { name: 'Done', exact: true }))
await page.waitForTimeout(400)
await film(1500)
for (let set = 0; set < 2; set++) {
  const card = await page.getByRole('heading', { name: 'Leg press' }).boundingBox()
  const y = card.y + 14
  await page.mouse.move(card.x + 30, y)
  await page.mouse.down()
  await film(600, (t) => page.mouse.move(card.x + 30 + 210 * ease(t), y + 5))
  await page.mouse.up()
  await film(250)
  await page.waitForTimeout(300)
  await film(set ? 2000 : 700)
}
await browser.close()
server.kill()
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(1000 / STEP), '-i', `${TMP}/%04d.png`, '-vf', 'scale=360:-2:flags=lanczos', '-c:v', 'libwebp_anim', '-quality', '72', '-compression_level', '6', '-loop', '0', 'docs/images/demo.webp'])
console.log(`${n} frames, ${(n * STEP) / 1000} seconds`)
