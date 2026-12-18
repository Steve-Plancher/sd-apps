import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseChangelog } from '../src/lib/updates.ts'

const root = new URL('../', import.meta.url)

function read(file) {
  try {
    return readFileSync(new URL(file, root), 'utf8')
  } catch {
    throw new Error(`Cannot read ${file}.`)
  }
}

function readJson(file) {
  const source = read(file)
  try {
    return JSON.parse(source)
  } catch {
    throw new Error(`Invalid JSON in ${file}.`)
  }
}

function query(command, args, failure) {
  try {
    return execFileSync(command, args, {
      cwd: fileURLToPath(root),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  } catch {
    throw new Error(failure)
  }
}

function checkVersion(release) {
  const version = readJson('package.json')?.version
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error('package.json version must be in X.Y.Z format.')
  }

  const tag = `v${version}`
  const lock = readJson('package-lock.json')
  const headings = read('CHANGELOG.md').matchAll(/^##[ \t]+(.+?)[ \t]*\r?$/gm)
  const latest = [...headings].find(([, heading]) => !/^(?:Unreleased|\[Unreleased\])$/i.test(heading))
  const changelogVersion = latest?.[1].match(/^\[?v?(\d+\.\d+\.\d+)\]?(?:$|[ \t])/)?.[1]
  // The app shows these notes, so each version needs its type and plain lines under an app heading.
  parseChangelog(read('CHANGELOG.md'))
  const problems = []

  if (lock?.version !== version) problems.push('package-lock.json version')
  if (lock?.packages?.['']?.version !== version) problems.push('package-lock.json root package version')
  if (changelogVersion !== version) problems.push('The newest release in CHANGELOG.md')

  if (release) {
    const tags = query('git', ['tag', '--points-at', 'HEAD'], 'Cannot read git tags on HEAD.')
    if (!tags.split('\n').includes(tag)) problems.push('The git tag on HEAD')
    const latestTag = query('gh', ['release', 'view', '--json', 'tagName', '--jq', '.tagName'],
      'Cannot read the latest GitHub release through gh.')
    if (latestTag !== tag) problems.push('The latest GitHub release tag')
  }

  for (const problem of problems) console.error(`${problem} must match package.json (${tag}).`)
  if (problems.length > 0) process.exitCode = 1
  else console.log(`Versions agree on ${tag}.`)
}

try {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length === 1 && args[0] !== '--release')) {
    throw new Error('Usage: npm run check-version -- [--release]')
  }
  checkVersion(args[0] === '--release')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
