// Photographs the refreshed screens, for judging by eye.
//   node scripts/compare/look.mjs <dist> <out folder> <phone|wide> [name ...]
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { IPHONE, launch } from './shared.mjs'

const [dist, out, size, ...only] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const server = spawn('node', ['scripts/compare/server.mjs', 'LOOK', dist, '4113'], { stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((ok) => server.stdout.once('data', ok))
const browser = await launch()
const context = await browser.newContext(size === 'phone' ? IPHONE : { viewport: { width: 779, height: 874 }, deviceScaleFactor: 1.6 })
const p = await context.newPage()
p.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
p.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text()))
const button = (name) => p.getByRole('button', { name, exact: true })
const go = async (hash) => { await p.evaluate((h) => { location.hash = h }, hash); await p.waitForTimeout(3200) }
const shot = async (name) => { if (!only.length || only.includes(name)) await p.screenshot({ path: `${out}/${name}.png` }) }
const want = (...names) => !only.length || names.some((n) => only.includes(n))
const below = async (name) => { await p.evaluate(() => scrollTo(0, innerHeight * 0.7)); await p.waitForTimeout(500); await shot(name); await p.evaluate(() => scrollTo(0, 0)) }
try {
  await p.goto('http://localhost:4113/#/body/home')
  await p.locator('canvas[data-ready=true]').waitFor({ timeout: 60000 })
  await p.waitForTimeout(700); await shot('reveal')
  await p.waitForTimeout(5000); await shot('home'); await below('home-below')
  if (want('home-recent')) {
    await button('Layers').click(); await p.getByRole('checkbox', { name: /Today/ }).click(); await p.getByRole('checkbox', { name: /recently/ }).click()
    await p.waitForTimeout(400); await shot('home-layers'); await button('Layers').click(); await p.waitForTimeout(1500); await shot('home-recent')
    await p.evaluate(() => localStorage.removeItem('sdbt-home-layers'))
  }
  for (const [name, hash] of Object.entries({ training: 'training', nutrition: 'nutrition', body: 'body', tape: 'body/tape', photos: 'body/photos', progress: 'progress',
    strength: 'progress/strength', weight: 'progress/weight', settings: 'settings', routine: 'training/routine', sleep: 'body/sleep', history: 'progress/workouts' })) {
    if (!want(name, `${name}-below`, name === 'progress' ? 'travel' : name)) continue
    await go(`#/body/${hash}`); await shot(name); await below(`${name}-below`)
    if (name === 'progress') { await p.getByRole('slider', { name: 'Day' }).fill('8'); await p.waitForTimeout(1500); await shot('travel') }
  }
  if (want('warmup', 'exercise', 'drag', 'swipe', 'best', 'summary', 'done')) {
    await go('#/body/training'); await button('Start workout').click(); await p.waitForTimeout(3000); await shot('warmup')
    await button('Done').click(); await p.getByRole('heading', { name: 'Leg press' }).waitFor(); await p.waitForTimeout(3500); await shot('exercise')
    const dial = await p.locator('.dial').first().boundingBox()
    await p.mouse.move(dial.x + dial.width / 2, dial.y + 90); await p.mouse.down(); await p.mouse.move(dial.x + dial.width / 2, dial.y + 60, { steps: 4 }); await p.waitForTimeout(150); await shot('drag')
    await p.mouse.move(dial.x + dial.width / 2, dial.y + 90, { steps: 4 }); await p.waitForTimeout(120); await p.mouse.up(); await p.waitForTimeout(700)
    const head = await p.getByRole('heading', { name: 'Leg press' }).boundingBox()
    const swipe = async (hold) => { await p.mouse.move(head.x + 40, head.y + 12); await p.mouse.down(); await p.mouse.move(head.x + 200, head.y + 18, { steps: 8 }); if (hold) { await p.waitForTimeout(250); await shot('swipe') } await p.mouse.up() }
    await swipe(true); await p.getByText(/Set 2 of 2/).first().waitFor(); await p.waitForTimeout(900); await swipe(false)
    await p.getByRole('heading', { name: 'Seated chest press' }).waitFor(); await p.waitForTimeout(700); await shot('best')
    for (let i = 0; i < 12 && !await p.getByRole('heading', { name: 'Visit summary' }).count(); i++) { await button('Done').click({ timeout: 4000 }).catch(() => {}); await p.waitForTimeout(700) }
    await p.getByRole('heading', { name: 'Visit summary' }).waitFor(); await p.waitForTimeout(2500); await shot('summary')
    await button('Finish visit').click(); await p.waitForTimeout(1100); await shot('finishing'); await p.waitForTimeout(5000); await shot('done')
  }
} catch (e) { console.log('STOPPED', e.message.split('\n').slice(0, 4).join(' | ')); await p.screenshot({ path: `${out}/stopped.png` }) }
await browser.close()
server.kill()
