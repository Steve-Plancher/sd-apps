import assert from 'node:assert/strict'
import { isUtf8 } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

// Hash normalized addresses so the allow list contains no raw addresses.
const allowedEmailHashes = new Set([
  'b0373516d594ddd199b25c3655332b354837e065c5cc232f5043189897900ca7', // Public support contact in npm deprecation metadata.
])

function hasServiceRoleJwt(line) {
  const tokens = line.matchAll(/(?<![\w-])eyJ[\w-]*\.([\w-]+)\.[\w-]*(?![\w-])/g)
  for (const [, payload] of tokens) {
    try {
      if (JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))?.role === 'service_role') return true
    } catch {
      // Skip strings that do not have a JSON payload.
    }
  }
  return false
}

function hasPrivateIp(line) {
  const addresses = line.matchAll(/(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?!\d|\.\d)/g)
  for (const [address] of addresses) {
    const octets = address.split('.').map(Number)
    const [first, second] = octets
    if (octets.some((octet) => octet > 255)) continue
    if (first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168)) return true
  }
  return false
}

function hasDisallowedEmail(line) {
  if (!line.includes('@')) return false
  const addresses = line.matchAll(/(?<![a-z0-9.!#$%&'*+/=?^_`{|}~-])([a-z0-9.!#$%&'*+/=?^_`{|}~-]+)@([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})(?![\w-])/gi)
  for (const [address, local, domain] of addresses) {
    if (/^(?:example\.com|users\.noreply\.github\.com)$/i.test(domain)) continue
    if (/^no-?reply(?:\+.*)?$/i.test(local)) continue
    const hash = createHash('sha256').update(address.toLowerCase()).digest('hex')
    if (allowedEmailHashes.has(hash)) continue
    return true
  }
  return false
}

const rules = [
  ['private key block', (line) => /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----/.test(line)],
  ['Supabase secret token', (line) => /\bsb_secret_[\w-]{16,}/.test(line)],
  ['service-role JWT', hasServiceRoleJwt],
  ['GitHub token', (line) => /\b(?:gh[pousr]_|github_pat_)[\w]{20,}/.test(line)],
  ['AWS credential', (line) => /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/.test(line) ||
    /\b(?:aws[_-]?)?secret[_-]?access[_-]?key["']?\s*[:=]\s*["']?[a-z0-9/+=]{40}(?![a-z0-9/+=])/i.test(line)],
  ['Resend token', (line) => /\bre_[\w-]{20,}/.test(line)],
  ['Slack token', (line) => /\bxox[bapres]-[\w-]{10,}/.test(line)],
  ['OpenAI or Anthropic token', (line) => /\bsk-[\w-]{20,}/.test(line)],
  ['private IPv4 address', hasPrivateIp],
  ['home directory path', (line) => /(?<![\w@.-])\/home\/[a-z0-9_][a-z0-9_.-]*/i.test(line)],
  ['email address', hasDisallowedEmail],
]

function selfTest() {
  const sample = 'z'.repeat(36)
  const joinAddress = (...octets) => octets.join('.')
  const email = (local, domain) => [local, domain].join('@')
  const jwt = (role) => [{ alg: 'HS256' }, { role }]
    .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url')).concat(sample).join('.')
  const cases = [
    ['private key block', ['-----BEGIN', 'PRIVATE', 'KEY-----'].join(' ')],
    ['Supabase secret token', ['sb', 'secret', sample].join('_')],
    ['service-role JWT', jwt('service_role')],
    ['GitHub token', ['ghp', sample].join('_')],
    ['GitHub token', ['github', 'pat', sample].join('_')],
    ['AWS credential', ['AK', 'IA', 'X'.repeat(16)].join('')],
    ['AWS credential', ['aws', 'secret', 'access', 'key'].join('_') + '=' + 'Y'.repeat(40)],
    ['Resend token', ['re', sample].join('_')],
    ['Slack token', ['xoxb', sample].join('-')],
    ['OpenAI or Anthropic token', ['sk', 'proj', sample].join('-')],
    ['OpenAI or Anthropic token', ['sk', 'ant', sample].join('-')],
    ['private IPv4 address', joinAddress(10, 0, 0, 1)],
    ['private IPv4 address', joinAddress(172, 31, 0, 1)],
    ['private IPv4 address', joinAddress(192, 168, 0, 1)],
    ['home directory path', ['', 'home', 'fixture'].join('/')],
    ['email address', email('fixture', 'example.net')],
  ]

  for (const [expected, value] of cases) {
    assert.deepEqual(rules.filter(([, matches]) => matches(value)).map(([label]) => label), [expected])
  }
  for (const value of [email('fixture', 'example.com'), email('no-reply', 'example.net'),
    email('fixture', 'users.noreply.github.com'), joinAddress(127, 0, 0, 1), joinAddress(172, 32, 0, 1),
    joinAddress(10, 0, 0, 256), jwt('authenticated')]) {
    assert.equal(rules.some(([, matches]) => matches(value)), false)
  }
}

function trackedFiles() {
  try {
    const paths = execFileSync('git', ['ls-files', '--cached', '-z'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 16 * 1024 * 1024,
    })
    return new Set(paths.split('\0').filter(Boolean))
  } catch {
    throw new Error('Cannot list tracked files through git.')
  }
}

function scan() {
  let failed = false
  for (const file of trackedFiles()) {
    const path = join(root, file)
    const display = rules.some(([, matches]) => matches(file)) ? '[redacted file name]' : file.replace(/[\r\n]/g, ' ')
    let bytes
    try {
      if (!lstatSync(path).isFile()) continue
      bytes = readFileSync(path)
    } catch (error) {
      if (error.code === 'ENOENT') continue
      throw new Error(`Cannot read tracked file ${display}.`)
    }

    if (bytes.includes(0) || !isUtf8(bytes)) continue
    const lines = bytes.toString('utf8').split(/\r\n?|\n/)
    for (const [index, line] of lines.entries()) {
      for (const [label, matches] of rules) {
        if (!matches(line)) continue
        failed = true
        console.error(`${display}:${index + 1}: ${label}`)
      }
    }
  }
  if (failed) process.exitCode = 1
  else console.log('Public repository check passed.')
}

try {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length === 1 && args[0] !== '--self-test')) {
    throw new Error('Usage: npm run check-public -- [--self-test]')
  }
  selfTest()
  if (args[0] === '--self-test') console.log('Public repository self-test passed.')
  else scan()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
