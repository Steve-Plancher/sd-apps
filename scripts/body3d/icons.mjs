// Renders public/body/muscles/{male,female}/<muscle>.webp: a close-up of the 3D body with one muscle lit.
// Run after build.mjs, or when the look in scene.ts changes: node scripts/body3d/icons.mjs
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'

const BACK = ['lats', 'upper_back', 'lower_back', 'glutes', 'hamstrings', 'calves', 'triceps']
const ONE_SIDE = ['biceps', 'triceps', 'forearms', 'shoulders', 'calves']
const entry = `
import * as THREE from 'three'
import { BodyScene } from '@/body/components/home/scene'
import { MUSCLES } from '@/body/types'
const BACK = ${JSON.stringify(BACK)}, ONE_SIDE = ${JSON.stringify(ONE_SIDE)}
window.muscles = Object.keys(MUSCLES)
window.start = async (model) => {
  document.body.innerHTML = '<div style="width:256px;height:256px"><canvas style="width:256px;height:256px"></canvas></div>'
  const s = window.scene = new BodyScene(document.querySelector('canvas'), model, () => {})
  await s.load()
}
window.shoot = (name) => {
  const s = window.scene
  s.settled = false
  s.update({ highlight: { [name]: 1 }, fat: null, lean: false, rings: [], offsets: {}, heightScale: 1 })
  for (const [n, m] of s.muscles) m.material.uniforms.uLevel.value = n === name ? 1 : 0
  const p = s.muscles.get(name).geometry.attributes.position, box = new THREE.Box3(), v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if ((!ONE_SIDE.includes(name) || v.x > 0) && (name !== 'lower_back' || (v.y > 1.0 && v.y < 1.3))) box.expandByPoint(v) }
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3())
  const back = BACK.includes(name), a = back ? Math.PI - 0.35 : 0.35
  const d = Math.max(size.x, size.y, 0.24) * 1.28 / (2 * Math.tan(Math.PI / 12))
  s.camera.position.set(c.x + Math.sin(a) * d, c.y + d * 0.06, c.z + Math.cos(a) * d)
  s.camera.lookAt(c)
  s.bloom.enabled = true
  s.composer.render()
  return document.querySelector('canvas').toDataURL('image/png')
}
`
const js = (await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'iife', write: false, alias: { '@': './src' } })).outputFiles[0].text
const holo = /:root \{\s*--holo-back[^}]*\}/.exec(readFileSync('src/index.css', 'utf8'))[0]
const server = createServer((req, res) => {
  if (/^\/body\/model\/(male|female)\.glb$/.test(req.url)) return res.end(readFileSync(`public${req.url}`))
  res.setHeader('content-type', 'text/html')
  res.end(`<style>${holo} body{margin:0}</style><body></body>`)
}).listen(4197, '127.0.0.1')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ deviceScaleFactor: 1 })
page.on('pageerror', (e) => { throw e })
for (const model of ['male', 'female']) {
  await page.goto('http://127.0.0.1:4197/')
  await page.addScriptTag({ content: js })
  await page.evaluate((m) => window.start(m), model)
  const dir = `public/body/muscles/${model}`
  mkdirSync(dir, { recursive: true })
  for (const name of await page.evaluate(() => window.muscles)) {
    const png = Buffer.from((await page.evaluate((n) => window.shoot(n), name)).split(',')[1], 'base64')
    writeFileSync(`${dir}/${name}.webp`, execFileSync('magick', ['png:-', '-resize', '144x144', '-quality', '80', 'webp:-'], { input: png }))
  }
}
await browser.close()
server.close()
