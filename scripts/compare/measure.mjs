// Movement, opening with no network, sizes and load times, for both versions.
//   node scripts/compare/measure.mjs
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { DIST, IPHONE, launch, OUT, serve, watch } from './shared.mjs'

mkdirSync(OUT, { recursive: true })
const button = (p, name) => p.getByRole('button', { name, exact: true })
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
const report = { movement: {}, offline: {}, size: {}, load: {}, addresses: {} }
const browser = await launch()

/* -------------------------------- movement -------------------------------- */

/** Where an element is drawn and how solid it is, every frame, from the moment it first moves. */
const record = (p, selector) => p.evaluate((sel) => {
  window.track = []
  const look = (now) => {
    const el = document.querySelector(sel)
    if (el) {
      const s = getComputedStyle(el)
      const m = new DOMMatrix(s.transform === 'none' ? '' : s.transform)
      const [tx = 0, ty = 0] = s.translate === 'none' ? [] : s.translate.split(' ').map(parseFloat)
      const dim = sel === 'dialog' ? Number(/(?:\/ |, )([\d.]+)\)$/.exec(getComputedStyle(el, '::backdrop').backgroundColor)?.[1] ?? 1) * Number(getComputedStyle(el, '::backdrop').opacity) : 0
      window.track.push([now, Number(s.opacity), m.e + tx, m.f + ty, m.a * (s.scale === 'none' ? 1 : parseFloat(s.scale)), dim])
    }
    if (window.track) requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}, selector)
const finishTrack = (p) => p.evaluate(() => { const t = window.track; window.track = null; return t })
/** Value of one column `ms` after the movement began. */
const at = (track, col, ms) => {
  let i = track.findIndex((r) => r[0] >= ms)
  if (i < 0) i = track.length - 1
  if (!i) return track[0][col]
  const [a, b] = [track[i - 1], track[i]]
  return a[col] + (b[col] - a[col]) * Math.min(1, (ms - a[0]) / (b[0] - a[0] || 1))
}
const MOVES = {
  'tab slides in': { selector: 'main > div', cols: { opacity: 1, x: 2, y: 3 }, run: (p) => p.getByRole('link', { name: 'Body', exact: true }).locator('visible=true').click() },
  'sheet rises': { selector: 'dialog', cols: { opacity: 1, y: 3, dim: 5 }, run: (p) => p.getByRole('button', { name: /^Lats/ }).click() },
  'tab icon pops': { selector: 'nav a[href="#/body/body"] svg', cols: { scale: 4 }, run: (p) => p.getByRole('link', { name: 'Body', exact: true }).locator('visible=true').click() },
}
const tracks = { OLD: {}, NEW: {} }
for (const version of ['OLD', 'NEW']) {
  const site = await serve(version)
  for (const [name, { selector, run }] of Object.entries(MOVES)) {
    const c = await browser.newContext({ ...IPHONE, serviceWorkers: 'block' })
    const p = await c.newPage()
    await p.goto(`${site.url}#/body/home`)
    await p.locator('canvas[data-ready=true]').waitFor({ timeout: 60000 })
    // The 3D view would steal frames from what is being measured.
    await p.waitForTimeout(900)
    await record(p, selector)
    await p.waitForTimeout(100)
    await run(p)
    await p.waitForTimeout(900)
    const all = await finishTrack(p)
    const moving = (r) => r[1] < 0.995 || Math.abs(r[4] - 1) > 0.005
    const first = all.findIndex(moving)
    tracks[version][name] = all.slice(first).map((r) => [r[0] - all[first][0], ...r.slice(1)])
    await c.close()
  }
  const c = await browser.newContext({ ...IPHONE, reducedMotion: 'reduce', serviceWorkers: 'block' })
  const p = await c.newPage()
  await p.goto(`${site.url}#/body/home`)
  await p.getByText('visits this week').waitFor()
  await record(p, 'main > div')
  await MOVES['tab slides in'].run(p)
  await p.waitForTimeout(400)
  report.movement[`${version} frames moving with reduced motion`] = (await finishTrack(p)).filter((r) => r[1] < 1 || r[2] || r[3]).length
  await c.close()
  await site.stop()
}
for (const [name, { cols }] of Object.entries(MOVES)) {
  const [o, n] = [tracks.OLD[name], tracks.NEW[name]]
  // Each starts between two frames, so try small shifts and keep the best fit.
  let best
  for (let shift = -20; shift <= 20; shift += 2) {
    const worst = Object.fromEntries(Object.entries(cols).map(([label, col]) => [label, 0 + Math.max(...Array.from({ length: 13 }, (_, i) => Math.abs(at(o, col, 24 + i * 20) - at(n, col, 24 + i * 20 + shift))))]))
    const sum = Object.entries(worst).reduce((t, [k, v]) => t + (k === 'x' || k === 'y' ? v / 18 : v), 0)
    if (!best || sum < best.sum) best = { sum, worst }
  }
  const length = (t) => Math.round(t.find((r, i) => i && t.slice(i).every((x) => x[1] > 0.995 && Math.abs(x[4] - 1) < 0.005 && Math.abs(x[3]) < 0.05))?.[0] ?? NaN)
  report.movement[name] = { 'OLD range': Object.fromEntries(Object.entries(cols).map(([k, c]) => [k, [Math.min(...o.map((r) => r[c])), Math.max(...o.map((r) => r[c]))].map((v) => Number(v.toFixed(2)))])), 'OLD ms': length(o), 'NEW ms': length(n), 'largest gap': Object.fromEntries(Object.entries(best.worst).map(([k, v]) => [k, Number(v.toFixed(3))])) }
}

/* ------------------------------- no network -------------------------------- */

for (const version of ['OLD', 'NEW']) {
  const result = {}
  const seen = new Set()
  let site = await serve(version)
  const c = await browser.newContext(IPHONE)
  watch(c, seen)
  let p = await c.newPage()
  await p.goto(`${site.url}#/body/training`)
  await button(p, 'Start workout').waitFor()
  await p.evaluate(() => navigator.serviceWorker.ready)
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 })
  await p.waitForTimeout(1500)
  await p.close()
  await c.setOffline(true)
  p = await c.newPage()
  const began = Date.now()
  await p.goto(`${site.url}#/body/training`, { timeout: 15000 }).catch(() => {})
  result['opens with no network'] = await button(p, 'Start workout').waitFor({ timeout: 6000 }).then(() => `yes, in ${((Date.now() - began) / 1000).toFixed(1)} s`, () => 'no')
  const log = async () => {
    await button(p, 'Start workout').click()
    await button(p, 'Done').click()
    for (const [name, weight, after] of [['Leg press', '95', 'Seated chest press'], ['Seated chest press', '50', 'Seated cable row']]) {
      await p.getByRole('heading', { name }).waitFor()
      await p.getByLabel(/^Weight/).fill(weight)
      await button(p, 'Done').click()
      await p.getByRole('heading', { name: after }).waitFor()
    }
  }
  if (result['opens with no network'] !== 'no') {
    await log()
    await p.reload()
    result['workout survives a refresh with no network'] = await p.getByRole('heading', { name: 'Seated cable row' }).waitFor({ timeout: 8000 }).then(() => 'yes', () => 'no')
  } else {
    // The fair second question: the app is already open when the signal drops.
    await c.setOffline(false)
    await p.goto(`${site.url}#/body/training`)
    await p.reload()
    await button(p, 'Start workout').waitFor()
    await c.setOffline(true)
    await log()
    result['workout can be logged if the app was already open'] = 'yes'
    result['workout survives a refresh with no network'] = 'no, the app does not open'
  }
  await c.setOffline(false)
  await p.goto(`${site.url}#/body/training`).catch(() => {})
  await p.reload().catch(() => {})
  const synced = async () => {
    const rows = await (await fetch(`${site.url}body/v1/records?seq=gt.0`, { headers: { authorization: 'Bearer x' } })).json()
    return rows.find((r) => r.kind === 'workout' && !r.data.finishedAt)?.data.sets.map((s) => s.weight)
  }
  for (let i = 0; i < 60 && !(await synced()); i++) await p.waitForTimeout(250)
  result['after reconnecting, the workout reached the server'] = JSON.stringify(await synced()) === '[95,50]' ? 'yes, both sets' : `no (${JSON.stringify(await synced())})`
  report.offline[version] = result
  report.addresses[version] = [...seen]
  await c.close()
  await site.stop()
}

/* ---------------------------------- sizes ---------------------------------- */

for (const version of ['OLD', 'NEW']) {
  const list = readdirSync(`${DIST[version]}/assets`).filter((f) => /\.(js|css)$/.test(f))
  const kb = (f) => { const raw = readFileSync(`${DIST[version]}/${f}`); return [raw.length / 1000, gzipSync(raw).length / 1000].map((n) => Number(n.toFixed(1))) }
  const files = Object.fromEntries(list.map((f) => [f.replace(/-[\w-]{8}\./, '.'), kb(`assets/${f}`)]))
  const total = (test) => Number(Object.entries(files).filter(([f]) => test(f)).reduce((t, [, [, z]]) => t + z, 0).toFixed(1))
  report.size[version] = { 'all JS, gzip kB': total((f) => f.endsWith('.js')), 'all CSS, gzip kB': total((f) => f.endsWith('.css')), 'sw.js [kB, gzip kB]': kb('sw.js'), files }
}

/* ------------------------------ saving a set ------------------------------- */

report.saving = {}
for (const version of ['OLD', 'NEW']) {
  const site = await serve(version)
  const c = await browser.newContext({ ...IPHONE, serviceWorkers: 'block' })
  const p = await c.newPage()
  await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await p.goto(`${site.url}#/body/training`)
  await button(p, 'Start workout').click()
  await button(p, 'Done').click()
  const times = []
  for (const name of ['Seated chest press', 'Seated cable row', 'Seated leg curl']) {
    times.push(await p.evaluate((next) => new Promise((ok) => {
      const began = performance.now()
      new MutationObserver((_, o) => { if (document.querySelector('main h2')?.textContent === next) { o.disconnect(); ok(performance.now() - began) } })
        .observe(document.body, { childList: true, subtree: true, characterData: true })
      ;[...document.querySelectorAll('main button')].find((b) => b.textContent === 'Done').click()
    }), name))
  }
  report.saving[`${version}: Done to next exercise, ms on a slow phone`] = times.map(Math.round)
  await c.close()
  await site.stop()
}

/* -------------------------------- load times ------------------------------- */

// Timed inside the page: from asking for it until its text is painted and at least half faded in.
// The versions take turns, so a slow moment on this laptop hits both.
const ROUNDS = Number(process.env.ROUNDS ?? 15)
for (const [label, hash, text] of [['Brain', '#/today', 'Water the test plant'], ['Body', '#/body/home', 'visits this week']]) {
  const sites = { OLD: await serve('OLD'), NEW: await serve('NEW') }
  const runs = { OLD: { first: [], again: [] }, NEW: { first: [], again: [] } }
  for (let i = 0; i < ROUNDS; i++) {
    for (const version of i % 2 ? ['NEW', 'OLD'] : ['OLD', 'NEW']) {
      const c = await browser.newContext(IPHONE)
      await c.addInitScript((text) => {
        const look = () => {
          const main = document.querySelector('main')
          const page = main?.querySelector(':scope > div') ?? main
          if (main?.innerText.includes(text) && Number(getComputedStyle(page).opacity) >= 0.5) requestAnimationFrame(() => { window.shownAt = performance.now() })
          else requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      }, text)
      const open = async () => {
        const p = await c.newPage()
        const cdp = await c.newCDPSession(p)
        await cdp.send('Network.enable')
        // About a good 4G signal, and a phone four times slower than this laptop.
        await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 85, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8 })
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
        await p.goto(sites[version].url + hash, { waitUntil: 'commit' })
        await p.waitForFunction(() => window.shownAt)
        return [p, await p.evaluate(() => window.shownAt)]
      }
      const [p, first] = await open()
      runs[version].first.push(first)
      await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60000 }).catch(() => {})
      await p.waitForTimeout(500)
      await p.close()
      runs[version].again.push((await open())[1])
      await c.close()
    }
  }
  const sum = (list) => { const l = [...list].sort((a, b) => a - b); return { middle: Math.round(median(l)), 'half of runs between': [Math.round(l[Math.floor(l.length / 4)]), Math.round(l[Math.floor(l.length * 3 / 4)])] } }
  for (const version of ['OLD', 'NEW']) {
    report.load[`${label} ${version}`] = { 'first visit, ms': sum(runs[version].first), 'next visit, ms': sum(runs[version].again) }
    await sites[version].stop()
  }
}
await browser.close()
writeFileSync(`${OUT}/measure.json`, JSON.stringify(report, null, 1))
console.log(JSON.stringify(report, null, 1))
