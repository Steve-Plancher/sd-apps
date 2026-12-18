// Photographs every screen of both versions at iPhone size and compares them pixel by pixel.
//   node scripts/compare/screens.mjs
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { IPHONE, launch, OUT, serve, watch } from './shared.mjs'

const button = (p, name) => p.getByRole('button', { name, exact: true })
const go = async (p, hash) => { await p.evaluate((h) => { location.hash = h }, hash); await p.waitForTimeout(650) }
const SCREENS = {
  nutrition: '#/body/nutrition', body: '#/body/body', 'body-sleep': '#/body/body/sleep', 'body-weight': '#/body/body/weight', 'body-tape': '#/body/body/tape',
  'body-profile': '#/body/body/profile', progress: '#/body/progress', visits: '#/body/progress/visits', strength: '#/body/progress/strength',
  weight: '#/body/progress/weight', tape: '#/body/progress/tape', 'body-fat': '#/body/progress/body-fat', 'progress-nutrition': '#/body/progress/nutrition',
  'progress-sleep': '#/body/progress/sleep', workouts: '#/body/progress/workouts', 'workout-detail': '#/body/progress/workout:w9', doctor: '#/body/progress/doctor',
  settings: '#/body/settings', plan: '#/body/settings/plan', credits: '#/body/settings/credits', training: '#/body/training', routine: '#/body/training/routine',
  'brain-today': '#/today', 'brain-habits': '#/habits', 'brain-habit': '#/habits/1', 'brain-insights': '#/insights', 'brain-task': '#/tasks/1',
  'brain-settings': '#/settings', 'brain-history': '#/settings/history',
}
const problems = []

async function shoot(version, browser, base, seen) {
  const shots = []
  const open = async (hash, { theme, empty } = {}) => {
    const context = await browser.newContext({ ...IPHONE, colorScheme: theme ?? 'light', serviceWorkers: 'block' })
    watch(context, seen)
    if (empty) {
      await context.route('**/body/v1/records*', (r) => r.fulfill({ json: [] }))
      await context.route('**/body/v1/rpc/sync_records', (r) => r.fulfill({ json: r.request().postDataJSON().p_rows }))
    }
    const p = await context.newPage()
    p.on('pageerror', (e) => problems.push(`${version}: ${e.message}`))
    await p.goto(base + hash)
    return p
  }
  const shot = async (p, name, full = true) => {
    await p.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running') && [...document.images].every((i) => i.complete || i.loading === 'lazy'), null, { timeout: 8000 }).catch(() => {})
    // The version line names the build, so it can't match. Videos and text cursors move by themselves.
    await p.addStyleTag({ content: 'footer{visibility:hidden!important} *{caret-color:transparent!important}' })
    await p.evaluate(() => { for (const v of document.querySelectorAll('video')) { v.controls = false; v.pause(); v.currentTime = 0 } scrollTo(0, 0) })
    await p.waitForTimeout(150)
    // A full-page photo stretches the window, and the 3D view would follow it. So: the 3D screens as seen, then the rest by scrolling.
    if (full && await p.locator('main canvas').count()) {
      await p.screenshot({ path: `${OUT}/${version}/${name}.png`, animations: 'disabled' })
      await p.evaluate(() => scrollTo(0, document.body.scrollHeight))
      await p.waitForTimeout(150)
      name += '-below'
      full = false
      shots.push(name.replace('-below', ''))
    }
    await p.screenshot({ path: `${OUT}/${version}/${name}.png`, fullPage: full, animations: 'disabled' })
    shots.push(name)
  }
  for (const theme of ['light', 'dark']) {
    const t = theme === 'dark' ? 'dark-' : ''
    const p = await open('#/body/home', { theme })
    await p.locator('canvas[data-ready=true]').waitFor({ timeout: 60000 })
    for (const img of await p.locator('main li img').all()) await img.scrollIntoViewIfNeeded()
    await p.waitForTimeout(600)
    await shot(p, `${t}home`)
    await button(p, 'Layers').click()
    await p.waitForTimeout(300)
    await shot(p, `${t}home-layers`, false)
    for (const layer of [/Measurement/, /body fat/, /lean mass/]) await p.getByRole('checkbox', { name: layer }).click()
    await button(p, 'Layers').click()
    await p.waitForTimeout(1200)
    await shot(p, `${t}home-all-layers`)
    await button(p, 'back').click()
    await p.waitForTimeout(3000)
    await shot(p, `${t}home-back`)
    await p.getByRole('button', { name: /^Lats/ }).click()
    await p.getByRole('button', { name: /Seated cable row/ }).click()
    await p.waitForTimeout(900)
    await shot(p, `${t}sheet-muscle`, false)
    await p.keyboard.press('Escape')
    for (const [name, hash] of Object.entries(SCREENS)) { await go(p, hash); await shot(p, t + name) }
    await p.context().close()
  }
  // Pop-ups and editors.
  let p = await open('#/body/nutrition')
  await p.getByText('Rice bowl').first().waitFor()
  await button(p, 'Enter meal').click(); await p.waitForTimeout(400); await shot(p, 'sheet-meal', false); await p.keyboard.press('Escape')
  await p.getByRole('button', { name: /^Edit/ }).first().click(); await p.waitForTimeout(400); await shot(p, 'sheet-meal-edit', false); await p.keyboard.press('Escape')
  await p.getByRole('button', { name: /^Delete/ }).first().click(); await p.waitForTimeout(400); await shot(p, 'sheet-meal-delete', false); await p.keyboard.press('Escape')
  await go(p, '#/body/body/tape')
  await p.getByRole('button', { name: /^How to measure/ }).first().click(); await p.locator('dialog canvas[data-ready=true]').waitFor({ timeout: 30000 }).catch(() => {}); await p.waitForTimeout(700); await shot(p, 'sheet-measure', false); await p.keyboard.press('Escape')
  await p.getByRole('button', { name: /^Edit/ }).first().click(); await p.waitForTimeout(200); await shot(p, 'tape-edit')
  await go(p, '#/body/training/routine')
  await button(p, 'Add exercise').click(); await p.waitForTimeout(400); await shot(p, 'sheet-exercises', false); await p.keyboard.press('Escape')
  await button(p, 'Short version').click(); await p.waitForTimeout(200); await shot(p, 'routine-short')
  await button(p, 'Restore starter plan').click(); await p.waitForTimeout(400); await shot(p, 'sheet-restore', false); await p.keyboard.press('Escape')
  // A workout from start to finish.
  await go(p, '#/body/training')
  await button(p, 'Start workout').click(); await p.waitForTimeout(500); await shot(p, 'visit-warmup')
  await button(p, 'Done').click(); await p.getByRole('heading', { name: 'Leg press' }).waitFor(); await p.waitForTimeout(400); await shot(p, 'visit-exercise')
  await p.getByRole('button', { name: /^Watch how to do/ }).click(); await p.waitForTimeout(900); await shot(p, 'sheet-watch', false); await p.keyboard.press('Escape')
  await button(p, '3 reps left').click(); await button(p, 'Done').click(); await p.getByRole('heading', { name: 'Seated chest press' }).waitFor()
  await button(p, 'Short version').click(); await p.waitForTimeout(500); await shot(p, 'visit-short')
  await button(p, 'Finish early').click(); await p.waitForTimeout(500); await shot(p, 'visit-summary')
  await p.getByRole('button', { name: /^Edit/ }).first().click(); await p.waitForTimeout(400); await shot(p, 'sheet-set', false); await p.keyboard.press('Escape')
  await button(p, 'Discard visit').click(); await p.waitForTimeout(400); await shot(p, 'sheet-discard', false); await button(p, 'Keep visit').click()
  await button(p, 'Good').click(); await button(p, 'Finish visit').click(); await p.getByText('That counts').waitFor(); await p.waitForTimeout(400); await shot(p, 'visit-done')
  await p.context().close()
  // First-time setup.
  p = await open('#/body/home', { empty: true })
  await p.getByRole('heading', { name: 'Set up Body' }).waitFor()
  const next = () => button(p, 'Continue').click().then(() => p.waitForTimeout(250))
  await shot(p, 'setup-1'); await next(); await shot(p, 'setup-2'); await next()
  await next(); await shot(p, 'setup-3-error')
  await button(p, 'Female').click(); await p.getByLabel('Birthday').fill('1991-06-01'); await p.getByLabel('Height: feet').selectOption('5'); await shot(p, 'setup-3'); await next()
  await p.getByLabel('Weight (lb)').fill('150'); await shot(p, 'setup-4'); await next()
  await shot(p, 'setup-5'); await p.getByRole('button', { name: /^Skip until/ }).click(); await p.waitForTimeout(250)
  await p.getByLabel('Your answer').selectOption('yes'); await shot(p, 'setup-7')
  await button(p, 'Finish setup').click(); await p.locator('canvas[data-ready=true]').waitFor({ timeout: 60000 }); await p.waitForTimeout(800); await shot(p, 'home-female')
  await p.context().close()
  return shots
}

rmSync(OUT, { recursive: true, force: true })
for (const d of ['OLD', 'NEW', 'diff']) mkdirSync(`${OUT}/${d}`, { recursive: true })
const browser = await launch()
const names = {}
const seen = { OLD: new Set(), NEW: new Set() }
await Promise.all(['OLD', 'NEW'].map(async (version) => {
  const site = await serve(version)
  try { names[version] = await shoot(version, browser, site.url, seen[version]) } finally { await site.stop() }
}))
await browser.close()

let different = 0
for (const name of names.OLD) {
  const [a, b, d] = ['OLD', 'NEW', 'diff'].map((v) => `${OUT}/${v}/${name}.png`)
  const size = (f) => execFileSync('magick', ['identify', '-format', '%wx%h', f]).toString()
  // 4% tolerance per pixel hides rounding in text smoothing, and nothing you could see.
  const r = spawnSync('magick', ['compare', '-metric', 'AE', '-fuzz', '4%', a, b, d])
  const pixels = size(a) === size(b) ? Number.parseFloat(r.stderr.toString()) : NaN
  if (pixels !== 0) { different++; console.log(`DIFF  ${name}: ${Number.isNaN(pixels) ? `${size(a)} and ${size(b)}` : `${pixels} pixels`}`) }
}
console.log(`${names.OLD.length} screens compared, ${different} different. NEW took ${names.NEW.length}.`)
console.log('addresses contacted:', JSON.stringify({ OLD: [...seen.OLD], NEW: [...seen.NEW] }))
console.log('page errors:', problems.length ? problems : 'none')
