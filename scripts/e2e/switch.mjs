// Run with: npm run test:e2e   (add SHOTS=<folder> to save screenshots)
// The logo switch, and Brain staying as it was.
import { api, check, BODY_DARK, BRAIN_DARK, fail, finish, GREENISH, heading, open, shot } from './harness.mjs'

const toBody = (p) => p.getByRole('button', { name: 'Switch to Body' })
const toBrain = (p) => p.getByRole('button', { name: 'Switch to Brain' })
const background = (p) => p.evaluate(() => getComputedStyle(document.body).backgroundColor)
const settled = (p) => p.waitForFunction(() => !document.documentElement.dataset.flip)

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
      [new URL(p.url()).hash, await background(p), await p.title()], ['#/body/home', BODY_DARK, 'SDBT'])
    check(`${size}: browser bar is dark`, await p.locator('meta[name="theme-color"]').first().getAttribute('content'), '#040507')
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
  check('back button returns to Body', await background(p), BODY_DARK)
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
  check('forced Dark: Brain', await background(p), BRAIN_DARK)
  await toBody(p).click()
  await heading(p, 'Home').waitFor()
  await settled(p)
  check('forced Dark: Body', await background(p), 'rgb(4, 5, 7)')
  await shot(p, 'phone-body-dark')
  await p.context().close()

  p = await open('#/body/home', { theme: 'light', colorScheme: 'dark' })
  await heading(p, 'Home').waitFor()
  check('forced Light on a dark phone: Body', await background(p), BODY_DARK)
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
      const img = await createImageBitmap(new Blob([Uint8Array.from(atob(f), (c) => c.charCodeAt(0))], { type: 'image/png' }))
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
  fail(err.message)
}
await finish('switch')
