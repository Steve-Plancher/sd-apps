// Makes the pictures in docs/images from a running copy with made-up data. Nothing live is contacted.
//   npx vite build --config scripts/compare/vite.config.ts --configLoader runner --outDir node_modules/.tmp/shots --emptyOutDir
//   node scripts/pictures.mjs
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { launch } from './compare/shared.mjs'

const OUT = 'docs/images', TMP = 'node_modules/.tmp/pictures', URL_ = 'http://localhost:4131'
rmSync(TMP, { recursive: true, force: true })
mkdirSync(TMP, { recursive: true })
const server = spawn('node', ['scripts/compare/server.mjs', 'PICTURES', 'node_modules/.tmp/shots', '4131'], { stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((ok) => server.stdout.once('data', ok))
const browser = await launch()
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const open = async (hash, theme, size = phone) => {
  const context = await browser.newContext({ ...size, colorScheme: theme, serviceWorkers: 'block' })
  await context.addInitScript((mode) => { localStorage.setItem('sdbt-theme', mode); localStorage.setItem('sdsb-theme', mode) }, theme)
  const page = await context.newPage()
  await page.goto(`${URL_}/#/${hash}`)
  await page.locator('canvas[data-ready=true]').waitFor({ timeout: 60000 })
  await page.waitForTimeout(7000)
  return page
}
const keep = async (page, name, rounded = true) => {
  await page.screenshot({ path: `${TMP}/${name}.png` })
  const corner = rounded ? ['(', '+clone', '-alpha', 'extract', '-fill', 'black', '-colorize', '100', '-fill', 'white', '-draw', 'roundrectangle 0,0 %[fx:w-1],%[fx:h-1] 64,64', ')', '-alpha', 'off', '-compose', 'CopyOpacity', '-composite'] : []
  execFileSync('magick', [`${TMP}/${name}.png`, ...corner.map((x) => x), '-define', 'png:compression-level=9', `${OUT}/${name}.png`])
}
for (const theme of ['dark', 'light']) {
  for (const [name, hash] of [[`sdsb-phone-${theme}`, 'today'], [`sdbt-phone-${theme}`, 'body/home']]) {
    const page = await open(hash, theme)
    await keep(page, name)
    await page.context().close()
  }
}
const wide = { viewport: { width: 1100, height: 760 }, deviceScaleFactor: 1.6 }
for (const [name, hash] of [['sdsb-wide', 'habits'], ['sdbt-wide', 'body/progress']]) {
  const page = await open(hash, 'dark', wide)
  await keep(page, name, false)
  await page.context().close()
}
const page = await open('body/training', 'dark')
await page.getByRole('button', { name: 'Start workout' }).click()
await page.getByRole('button', { name: 'Done', exact: true }).click()
await page.getByRole('heading', { name: 'Leg press' }).waitFor()
await page.waitForTimeout(6000)
await keep(page, 'sdbt-workout')
await browser.close()
server.kill()
