// Every Brain feature, used the way a person would, and checked against what the server saved.
// Run alone with: node scripts/e2e/brain.mjs [words in the feature's name]
// It is also run on the app from before the refresh, so it lists what must never be lost.
import { brainServer, check, fail, finish, open } from './harness.mjs'
import { FEATURES } from './brain-features.mjs'

const only = process.argv.slice(2).join(' ').toLowerCase()
for (const [area, name, start, run, options = {}] of FEATURES) {
  if (only && !`${area} ${name}`.toLowerCase().includes(only)) continue
  const p = await open(start, { ...options, brain: options.brain?.() })
  try {
    if (!options.noHeading) await p.locator('h1, #task-title').first().waitFor()
    await run(p, brainServer.tables)
    const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    const bad = p.problems.filter((x) => !x.includes('GPU stall') && !options.expect?.test(x))
    if (wide || bad.length) throw new Error(wide ? 'the page scrolls sideways' : bad[0])
    check(`${area}: ${name}`, true)
  } catch (e) { fail(`${area}: ${name}: ${e.message.split('\n').slice(0, 3).join(' | ')}`) }
  await p.context().close()
}
await finish('Brain')
