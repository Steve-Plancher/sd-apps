// Makes the made-up person's progress photos: pictures of the app's own 3D body, shaped by
// the made-up tape readings. No real person is in them.
//   node scripts/compare/photos.mjs <dist>
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { launch } from './shared.mjs'

const out = new URL('./photos/', import.meta.url).pathname
rmSync(out, { recursive: true, force: true })
const server = spawn('node', ['scripts/compare/server.mjs', 'PHOTOS', process.argv[2], '4114'], { stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((ok) => server.stdout.once('data', ok))
const browser = await launch()
const p = await browser.newPage({ viewport: { width: 1000, height: 1100 }, deviceScaleFactor: 1 })
await p.goto('http://localhost:4114/#/body/progress')
await p.locator('canvas[data-ready=true]').waitFor({ timeout: 60000 })
await p.waitForTimeout(8000)
const slider = p.getByRole('slider', { name: 'Day' })
const days = Number(await slider.getAttribute('max'))
mkdirSync(out)
for (const ago of [182, 121, 60, 5]) {
  await slider.fill(String(Math.max(0, days - ago)))
  await p.waitForTimeout(2500)
  const png = await p.screenshot({ clip: { x: 12, y: 85, width: 445, height: 985 } })
  execFileSync('magick', ['png:-', '-gravity', 'center', '-background', '#060405', '-extent', '740x985', '-quality', '86', `${out}photo-${String(ago).padStart(3, '0')}.webp`], { input: png })
}
await browser.close()
server.kill()
