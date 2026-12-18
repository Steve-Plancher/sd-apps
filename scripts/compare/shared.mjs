import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const NEW = fileURLToPath(new URL('../..', import.meta.url))
export const DIST = { OLD: `${NEW}/../secondbrain-old/node_modules/.tmp/compare`, NEW: process.env.NEW_DIST ?? `${NEW}/node_modules/.tmp/compare` }
export const PORT = { OLD: 4111, NEW: 4112 }
export const OUT = `${NEW}/node_modules/.tmp/compare-report`

/** Fresh servers for a check, apart from the two that compare.sh runs. */
export async function serve(version) {
  const child = spawn('node', [`${NEW}/scripts/compare/server.mjs`, version, DIST[version], String(PORT[version])], { stdio: ['ignore', 'pipe', 'inherit'] })
  await new Promise((ok, no) => { child.stdout.once('data', ok); child.once('exit', () => no(new Error(`${version} did not start`))) })
  return { url: `http://localhost:${PORT[version]}/`, stop: () => new Promise((r) => { child.once('exit', r); child.kill() }) }
}
export const launch = () => chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
/** iPhone 14 and 15: 390 × 844 points. */
export const IPHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }

/** Remember every address a browser context asks for, service worker included. */
export function watch(context, seen) {
  context.on('request', (r) => seen.add(new URL(r.url()).host || new URL(r.url()).protocol))
}
