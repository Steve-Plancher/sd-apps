// Run with: npm run test:e2e. The real app syncing between two devices through a fake Body server.
import { check, fail, finish, heading, open, PROFILE, saved } from './harness.mjs'
import { bodyServer } from './fake-server.mjs'

const button = (p, name) => p.getByRole('button', { name, exact: true })
const onServer = (kind) => [...bodyServer.rows.values()].filter((r) => r.kind === kind && !r.deleted).map((r) => r.data)
const until = async (test) => {
  for (let i = 0; i < 100; i++) {
    if (await test()) return true
    await new Promise((r) => setTimeout(r, 100))
  }
  return false
}
const harmless = (p) => p.problems.filter((x) => !/GPU stall|503|Failed to load resource/.test(x))

try {
  // Laptop: already has data from before the server existed.
  const laptop = await open('#/body/training', { size: 'desktop', records: {
    reading: { w: { site: 'weight', value: 230, unit: 'lb', date: '2026-12-01' } } } })
  check('data entered before the server existed is sent up', await until(() => onServer('reading').length === 1 && onServer('profile').length === 1))
  await button(laptop, 'Start workout').click()
  await button(laptop, 'Done').click()
  await laptop.getByLabel(/^Weight/).fill('90')
  await button(laptop, 'Done').click()
  check('a set reaches the server by itself', await until(() => onServer('workout')[0]?.sets.length === 1))

  // Phone: a new device, so nothing stored yet.
  const phone = await open('#/body/home', { setup: false })
  await phone.getByText('visits this week').waitFor()
  check('a new device skips setup and gets everything', [(await saved(phone, 'profile'))[0].goal, (await saved(phone, 'reading')).length], [PROFILE.goal, 1])
  await phone.getByRole('link', { name: 'Continue workout' }).click()
  await phone.getByRole('heading', { name: 'Seated chest press' }).waitFor()
  check('the open workout carries on where it was', true)

  bodyServer.down = true
  await phone.getByLabel(/^Weight/).fill('50')
  await button(phone, 'Done').click()
  await phone.getByRole('heading', { name: 'Seated cable row' }).waitFor()
  check('server down: the set is still saved on the phone', (await saved(phone, 'workout'))[0].sets.length, 2)
  await phone.waitForTimeout(2500)
  check('and has not been sent', onServer('workout')[0].sets.length, 1)
  bodyServer.down = false
  check('server back: it goes out without help', await until(() => onServer('workout')[0].sets.length === 2))

  await laptop.reload()
  check('the laptop picks it up', await until(async () => (await saved(laptop, 'workout'))[0].sets.length === 2))
  await laptop.evaluate(() => { location.hash = '#/body/settings' })
  await heading(laptop, 'Body settings').waitFor()
  await laptop.getByText('Saved on this device and on your server.').waitFor()
  check('Settings says where the data is', true)
  check('no errors on either device', [...harmless(laptop), ...harmless(phone)], [])
} catch (e) {
  fail(e.message.split('\n').slice(0, 3).join(' | '))
}
await finish('sync')
