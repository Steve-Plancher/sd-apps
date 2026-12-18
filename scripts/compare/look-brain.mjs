// Photographs Brain's screens, for judging by eye.
//   node scripts/compare/look-brain.mjs <dist> <out folder> <phone|wide> <dark|light> [screen ...]
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { IPHONE, launch } from './shared.mjs'
const [dist, out, size, theme, ...only] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const port = process.env.PORT ?? '4120'
const server = spawn('node', ['scripts/compare/server.mjs', 'LOOK', dist, port], { stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((ok) => server.stdout.once('data', ok))
const browser = await launch()
const context = await browser.newContext({ ...(size === 'phone' ? IPHONE : { viewport: { width: 779, height: 874 }, deviceScaleFactor: 1.5 }), colorScheme: theme, serviceWorkers: 'block' })
const p = await context.newPage()
p.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
p.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text()))
try {
  await p.goto(`http://localhost:${port}/#/today`)
  await p.locator('h1').first().waitFor()
  const SCREENS = { today: 'today', task: 'tasks/21', repeat: 'tasks/23', habits: 'habits', habit: 'habits/1', insights: 'insights', settings: 'settings', history: 'settings/history' }
  for (const [name, hash] of Object.entries(SCREENS)) {
    if (only.length && !only.includes(name)) continue
    await p.evaluate((h) => { location.hash = `#/${h}` }, hash)
    await p.waitForTimeout(3500)
    await p.screenshot({ path: `${out}/${name}.png` })
    await p.evaluate(() => scrollTo(0, innerHeight * 0.75)); await p.waitForTimeout(500)
    await p.screenshot({ path: `${out}/${name}-below.png` })
  }
} catch (e) { console.log('STOPPED', e.message.split('\n')[0]) }
await browser.close(); server.kill()
