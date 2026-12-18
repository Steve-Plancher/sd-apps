// The one inline script in index.html is allowed by its fingerprint. Change the script, and this says what to put in vercel.json.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const scripts = [...readFileSync(new URL('index.html', root), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) =>
  `'sha256-${createHash('sha256').update(code).digest('base64')}'`)
const policy = JSON.parse(readFileSync(new URL('vercel.json', root), 'utf8')).headers[0].headers.find(({ key }) => key === 'Content-Security-Policy').value
const allowed = policy.match(/'sha256-[^']+'/g) ?? []
if (scripts.join() !== allowed.join()) {
  console.error(`vercel.json must allow exactly: ${scripts.join(' ')}`)
  process.exit(1)
}
console.log('Security headers match index.html.')
