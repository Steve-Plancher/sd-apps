import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { compareVersions, newsSince, parseChangelog } from '../src/lib/updates'

const log = (body: string) => `# Changelog\n\n## Unreleased\n\n${body}`
const { releases } = parseChangelog(log(`
## v1.10.0 - 2026-12-20

Type: Security, New features

### SDSB and SDBT

- Both.

### SDBT

- Body only.

## v1.9.1 - 2026-12-19

Type: Fixes

### SDSB

- Small fix.

## v1.9.0 - 2026-12-18

Type: New features

### SDSB

- Brain only.
`))

test('1.10 is newer than 1.9', () => assert.ok(compareVersions('1.10.0', '1.9.1') > 0))
test('each app gets its own lines, and everything missed', () => {
  assert.deepEqual(newsSince(releases, 'body', '1.8.0'), { version: '1.10.0', date: '2026-12-20', types: ['security', 'features'], lines: ['Both.', 'Body only.'] })
  assert.deepEqual(newsSince(releases, 'brain', '1.8.0')?.lines, ['Both.', 'Brain only.'])
})
test('nothing new, small fixes and the other app’s changes stay quiet', () => {
  assert.equal(newsSince(releases, 'brain', '1.10.0'), null)
  assert.equal(newsSince(releases.slice(1), 'brain', '1.9.0'), null)
  assert.equal(newsSince(releases.slice(1), 'body', '1.8.0'), null)
})
test('a device from before the window only hears about the running version', () => {
  assert.deepEqual(newsSince(releases, 'brain', null)?.lines, ['Both.'])
  assert.equal(newsSince(releases.slice(1), 'brain', null), null)
})
test('a changelog the app couldn’t show is refused', () => {
  for (const bad of ['### SDSB\n\n- No type.', 'Type: Big\n\n### SDSB\n\n- A.', 'Type: Fixes', 'Type: Fixes\n\n### Brain\n\n- A.', 'Type: Fixes\n\n- No app.', '## 1.2 - today'])
    assert.throws(() => parseChangelog(log(bad)), /CHANGELOG\.md/, bad)
})
test('the real changelog can be shown', () => assert.ok(parseChangelog(readFileSync('CHANGELOG.md', 'utf8')).releases.length > 8))
