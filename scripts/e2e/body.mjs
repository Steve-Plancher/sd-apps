// Run with: npm run test:e2e   (add SHOTS=<folder> to save screenshots)
// Body as a person uses it: setup, a workout with a refresh in the middle, food, measurements, review.
import { api, check, fail, finish, heading, open, saved, shot } from './harness.mjs'

const local = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return local(d) }
const button = (p, name) => p.getByRole('button', { name, exact: true })
const noSideScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
const tab = (p, name) => p.getByRole('link', { name, exact: true }).locator('visible=true').click()
const step = async (name, run) => {
  try { await run() } catch (e) { fail(`${name}: ${e.message.split('\n').slice(0, 3).join(' | ')}`) }
}

await step('setup', async () => {
  const p = await open('#/body/home', { setup: false })
  await heading(p, 'Set up Body').waitFor()
  await shot(p, 'setup-1')
  const go = () => button(p, 'Continue').click()
  await go()
  await go()
  await p.getByLabel('Birthday').waitFor()
  await go()
  check('setup: says what is missing', await p.getByRole('alert').innerText(), 'Choose your gender.')
  await button(p, 'Other').click()
  check('setup: Other asks which 3D body', await button(p, 'Female body').count(), 1)
  await button(p, 'Male').click()
  check('setup: Male needs no 3D question', await button(p, 'Female body').count(), 0)
  await p.getByLabel('Birthday').fill('1991-06-01')
  await p.getByLabel('Height: feet').selectOption('5')
  await p.getByLabel('Height: inches').selectOption('10')
  await button(p, 'Metric: kg, cm').click()
  check('setup: switching units converts the height', await p.getByLabel('Height (cm)').inputValue(), '178')
  await button(p, 'US: lb, ft, in').click()
  await shot(p, 'setup-3')
  await go()
  await p.getByLabel('Weight (lb)').fill('195,5')
  await p.reload()
  check('setup: a refresh keeps the answers', await p.getByLabel('Weight (lb)').inputValue(), '195,5')
  await go()
  const tape = { Neck: 16, Chest: 42, Waist: 38, Hips: 41, 'Upper arm': 14, Wrist: 7, Thigh: 23, Calf: 15 }
  const fields = Object.entries(tape)
  for (const [i, [name, value]] of fields.entries()) {
    if (i === 4) await go()
    await p.getByLabel(`${name} (in)`, { exact: true }).fill(String(value))
  }
  const help = button(p, 'How to measure: Thigh')
  await help.click()
  await p.getByRole('dialog').getByRole('img').first().waitFor()
  await p.waitForTimeout(2500)
  check('help: the photo loads', await p.getByRole('dialog').locator('img').first().evaluate((i) => i.complete && i.naturalWidth > 0))
  await shot(p, 'setup-help')
  await p.keyboard.press('Escape')
  check('help: closing keeps what was typed', await p.getByLabel('Thigh (in)', { exact: true }).inputValue(), '23')
  await go()
  await p.getByLabel('Your answer').selectOption('no')
  await button(p, 'Finish setup').click()
  await p.getByText('visits this week').waitFor()
  check('setup: saves the profile and nine readings', [(await saved(p, 'profile')).length, (await saved(p, 'reading')).length], [1, 9])
  check('setup: a comma works as a decimal', (await saved(p, 'reading')).find((r) => r.site === 'weight').value, 195.5)
  await p.locator('canvas[data-ready=true]').waitFor({ timeout: 60000 })
  await shot(p, 'home')
  check('home: no sideways scroll', await noSideScroll(p))
  await button(p, 'Layers').click()
  await p.getByRole('checkbox', { name: /Estimated body fat/ }).click()
  await p.getByText(/Estimated body fat: \d+–\d+%/).waitFor()
  await p.keyboard.press('Escape')
  await p.getByRole('button', { name: /^Lats/ }).click()
  await p.getByRole('button', { name: /Seated cable row/ }).click()
  await p.waitForFunction(() => document.querySelector('dialog video')?.readyState >= 2, null, { timeout: 15000 })
  check('home: a muscle lists exercises and plays the video', true)
  await shot(p, 'home-muscle')
  check('setup and home: no errors', p.problems.filter((x) => !x.includes('GPU stall')), [])
  await p.context().close()
})

await step('setup without tape', async () => {
  const p = await open('#/body/home', { setup: false })
  await heading(p, 'Set up Body').waitFor()
  await button(p, 'Continue').click()
  await button(p, 'Continue').click()
  await button(p, 'Male').click()
  await p.getByLabel('Birthday').fill('1991-06-01')
  await p.getByLabel('Height: feet').selectOption('6')
  await button(p, 'Continue').click()
  await p.getByLabel('Weight (lb)').fill('230')
  await button(p, 'Continue').click()
  await p.getByLabel('Neck (in)', { exact: true }).fill('17')
  const later = await p.context().newPage()
  await later.goto(p.url())
  check('setup: closing and reopening keeps every answer', await later.getByLabel('Neck (in)', { exact: true }).inputValue(), '17')
  await shot(later, 'setup-tape')
  await later.getByRole('button', { name: /^Skip until/ }).click()
  await later.getByLabel('Your answer').selectOption('no')
  await button(later, 'Finish setup').click()
  await later.getByText('visits this week').waitFor()
  check('setup: tape can wait, and what was typed is saved',
    (await saved(later, 'reading')).map((r) => [r.site, r.value]).sort(), [['neck', 17], ['weight', 230]])
  await tab(later, 'Body')
  await later.getByText('1 of 8 measured').waitFor()
  await p.context().close()
})

await step('workout', async () => {
  const p = await open('#/body/training')
  await button(p, 'Start workout').waitFor()
  await shot(p, 'training')
  await button(p, 'Start workout').click()
  await button(p, 'Done').click()
  await p.getByRole('heading', { name: 'Leg press' }).waitFor()
  check('workout: first weight is blank', await p.getByLabel(/^Weight/).inputValue(), '')
  await p.getByLabel(/^Weight/).fill('90')
  await button(p, '4 reps left').click()
  await shot(p, 'workout')
  check('workout: no sideways scroll', await noSideScroll(p))
  await button(p, 'Done').click()
  await p.getByRole('heading', { name: 'Seated chest press' }).waitFor()
  await p.reload()
  await p.getByRole('heading', { name: 'Seated chest press' }).waitFor()
  check('workout: a refresh lands on the same step', true)
  await button(p, 'Switch to Brain').click()
  await p.getByText('Water the test plant').waitFor()
  await button(p, 'Switch to Body').click()
  await p.getByRole('link', { name: 'Continue workout' }).click()
  await p.getByRole('heading', { name: 'Seated chest press' }).waitFor()
  check('workout: flipping to Brain and back loses nothing', (await saved(p, 'workout'))[0].sets.length, 1)
  await p.context().setOffline(true)
  for (const name of ['Seated cable row', 'Seated leg curl', 'Visit summary']) {
    await p.getByLabel(/^Weight/).fill('50')
    await button(p, 'Done').click()
    await p.getByRole('heading', { name }).waitFor()
  }
  await button(p, 'Good').click()
  await shot(p, 'workout-summary')
  await button(p, 'Finish visit').click()
  const [w] = await saved(p, 'workout')
  check('workout: finishes with no signal', [!!w.finishedAt, w.kind, w.date, w.sets.map((s) => s.weight), w.sets[0].repsLeft, w.feel],
    [true, 'full', local(), [90, 50, 50, 50], 4, 'good'])
  await p.context().setOffline(false)
  await shot(p, 'workout-done')

  await p.goto(p.url().replace(/#.*/, '#/body/home'))
  await tab(p, 'Training')
  await button(p, 'Start workout').click()
  await button(p, 'Short version').click()
  await button(p, 'Done').click()
  await p.getByRole('heading', { name: 'Leg press' }).waitFor()
  check('next time: last weight is filled in', await p.getByLabel(/^Weight/).inputValue(), '90')
  await button(p, 'Done').click()
  await p.getByRole('heading', { name: 'Seated chest press' }).waitFor()
  await button(p, 'Done').click()
  await button(p, 'Finish visit').click()
  check('short version: counts as its own kind', (await saved(p, 'workout')).map((x) => x.kind).sort(), ['full', 'short'])
  await tab(p, 'Home')
  await p.getByText('2 of 3').waitFor()
  check('home: both visits count toward the week', true)
  check('workout: no errors', p.problems.filter((x) => !/ERR_INTERNET|GPU stall/.test(x)), [])
  await p.context().close()
})

await step('routine editor', async () => {
  const p = await open('#/body/training/routine')
  await p.getByRole('heading').first().waitFor()
  await shot(p, 'routine')
  check('routine editor: fits and has no errors', [await noSideScroll(p), p.problems], [true, []])
  await p.context().close()
})

const visits = Object.fromEntries([9, 11, 16, 18, 23].map((n, i) => [`w${n}`, {
  routineId: 'starter', name: 'Starter workout', date: ago(n), kind: i === 1 ? 'short' : 'full', startedAt: `${ago(n)}T15:00:00Z`,
  finishedAt: `${ago(n)}T16:00:00Z`, warmupDone: true, warmupMinutes: 5, items: [{ exerciseId: 'leg-press', sets: 1, reps: 8 }],
  sets: [{ id: `s${n}`, exerciseId: 'leg-press', weight: n > 16 ? 90 : 100, unit: 'lb', reps: 8, repsLeft: 4, at: `${ago(n)}T15:30:00Z` }], feel: 'good',
}]))
const tapeRows = Object.fromEntries([60, 30, 2].flatMap((n, i) =>
  Object.entries({ weight: 198 - i, waist: 39 - i / 2, neck: 16, hips: 41, chest: 42, arm: 14 + i / 4, wrist: 7, thigh: 23, calf: 15 }).map(([site, value]) =>
    [`${site}${n}`, { site, value, unit: site === 'weight' ? 'lb' : 'in', date: ago(n) }])))
const records = {
  profile: { profile: { goal: 'habit', goalNote: '', weeklyTarget: 3, likelyDays: [1, 3, 6], likelyTime: '10:00', birthday: '1991-06-01', gender: 'male', bodyModel: 'male', heightCm: 178, weightUnit: 'lb', lengthUnit: 'in', safetyFlag: false, completedAt: `${ago(60)}T12:00:00Z` } },
  workout: visits, reading: tapeRows,
  sleep: { a: { date: ago(1), hours: 7.5, quality: 4 }, b: { date: ago(2), hours: 6, quality: 2 } },
  meal: { m: { name: 'Lunch', date: local(), at: new Date().toISOString(), source: 'manual', items: [{ name: 'Rice', portion: '1 cup', calories: 200, protein: null, estimated: false }] } },
}

for (const size of ['phone', 'desktop']) await step(`every screen, ${size}`, async () => {
  const p = await open('#/body/nutrition', { records, size })
  for (const path of ['nutrition', 'body', 'body/profile', 'progress', 'progress/visits', 'progress/strength', 'progress/weight', 'progress/tape',
    'progress/nutrition', 'progress/sleep', 'progress/workouts', 'progress/workout:w9', 'progress/doctor', 'settings', 'settings/plan', 'settings/credits', 'training', 'training/routine']) {
    await p.evaluate((h) => { location.hash = h }, `#/body/${path}`)
    await p.waitForTimeout(500)
    const text = await p.locator('main').innerText()
    if (!(await noSideScroll(p)) || text.trim().length < 20 || p.problems.length) {
      fail(`${size} ${path}: scrolls ${!(await noSideScroll(p))}, text ${text.trim().length}, ${p.problems.splice(0).join('; ')}`)
    }
    await shot(p, `${size}-${path.replace(/[/:]/g, '-')}`)
  }
  check(`${size}: all 18 screens open and fit`, true)
  check(`${size}: Body never called Brain's API`, api.requests.filter((r) => r.includes('/rest/')), [])
  await p.context().close()
})

await step('look and motion', async () => {
  const p = await open('#/body/home', { theme: 'dark' })
  await p.locator('canvas[data-ready=true]').waitFor({ timeout: 60000 })
  await p.getByRole('heading', { name: 'Muscles' }).scrollIntoViewIfNeeded()
  for (const img of await p.locator('main li img').all()) await img.scrollIntoViewIfNeeded()
  await p.waitForFunction(() => [...document.querySelectorAll('main li img')].every((i) => i.complete && i.naturalWidth))
  check('home: every muscle has its picture', await p.locator('main li img').count(), 14)
  await p.evaluate(() => scrollTo(0, 0))
  await shot(p, 'home-dark')
  await p.evaluate(() => {
    window.ran = []
    // Motion has no named CSS animations, so watch the page itself rise into place.
    const look = () => {
      const page = document.querySelector('main > div')
      if (page && Number(getComputedStyle(page).opacity) < 0.99) window.ran.push('page-in')
      requestAnimationFrame(look)
    }
    look()
  })
  await tab(p, 'Body')
  await heading(p, 'Body').waitFor()
  await p.waitForFunction(() => window.ran.includes('page-in'), null, { timeout: 3000 })
  check('tabs: a short slide, then nothing left running', await p.waitForFunction(() => document.getAnimations().length === 0, null, { timeout: 3000 }).then(() => true))
  await p.context().close()
  const still = await open('#/body/home', { reducedMotion: 'reduce' })
  await tab(still, 'Training')
  await heading(still, 'Training').waitFor()
  check('reduced motion: tabs change with no animation', await still.evaluate(() => document.getAnimations().length), 0)
  await still.context().close()
})

await step('tape reminder', async () => {
  const p = await open('#/body/home', { records: { profile: records.profile } })
  await p.getByRole('link', { name: /Tape measurements are due/ }).click()
  await p.waitForFunction(() => location.hash === '#/body/body/tape')
  check('home: shows the tape reminder until it is done', p.problems, [])
  await p.context().close()
})

await step('review', async () => {
  const p = await open('#/body/progress', { records })
  await p.getByText('What got in the way?').waitFor()
  await p.getByRole('radio', { name: 'Tired' }).check()
  await button(p, 'Save answer').click()
  await button(p, 'Accept suggestion for Leg press').click()
  await p.waitForTimeout(300)
  await shot(p, 'review')
  await p.reload()
  await heading(p, 'Progress').waitFor()
  const [r] = await saved(p, 'review')
  check('review: the reason and the accepted weight are kept', [r?.reason, r?.suggestions.map((x) => [x.to, x.decision])], ['tired', [[110, 'accepted']]])
  check('review: it never asks twice', await p.getByText('What got in the way?').count(), 0)
  await tab(p, 'Training')
  await button(p, 'Start workout').click()
  await button(p, 'Done').click()
  await p.getByRole('heading', { name: 'Leg press' }).waitFor()
  check('review: the next workout uses it', await p.getByLabel(/^Weight/).inputValue(), '110')
  await p.context().close()
})
await finish('Body')
