#!/usr/bin/env bash
# Release SD APPS. Pass patch, minor, or major. The default is patch.
set -euo pipefail
cd "$(dirname "$0")/.."

LEVEL=${1:-patch}
if [ "$#" -gt 1 ] || [[ "$LEVEL" != patch && "$LEVEL" != minor && "$LEVEL" != major ]]; then
  echo "Usage: npm run release -- [patch|minor|major]" >&2
  exit 1
fi

STATUS=$(git status --porcelain)
if [ -n "$STATUS" ]; then
  echo "Commit or stash the uncommitted changes before releasing." >&2
  git status --short
  exit 1
fi

BRANCH=$(git branch --show-current)
if [ "$BRANCH" != main ]; then
  echo "Switch to main before releasing." >&2
  exit 1
fi

git fetch -q origin
HEAD_COMMIT=$(git rev-parse --verify HEAD)
MAIN_COMMIT=$(git rev-parse --verify origin/main)
if [ "$HEAD_COMMIT" != "$MAIN_COMMIT" ]; then
  echo "Sync main with origin/main before releasing." >&2
  exit 1
fi

npm run check-version
if ! command -v gh > /dev/null; then
  echo "Install and authenticate gh before releasing." >&2
  exit 1
fi
REPO=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
if [ -z "$REPO" ]; then
  echo "Could not resolve the GitHub repository through gh." >&2
  exit 1
fi

NOTES=$(mktemp)
trap 'rm -f "$NOTES"' EXIT
TAG=$(node --input-type=module - "$LEVEL" "$NOTES" <<'NODE'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const [level, notes] = process.argv.slice(2)
const changelog = 'CHANGELOG.md'
const source = readFileSync(changelog, 'utf8')
const [unreleased, next] = source.matchAll(/^##[ \t]+(.+?)[ \t]*\r?$/gm)

if (!unreleased || !/^(?:Unreleased|\[Unreleased\])$/i.test(unreleased[1])) {
  console.error('Add an Unreleased section at the top of CHANGELOG.md.')
  process.exit(1)
}

const body = source.slice(unreleased.index + unreleased[0].length, next?.index).trim()
const hasEntries = body.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/).some((line) => {
  const entry = line.trim()
  return entry && !/^(?:#{1,6}(?:\s|$)|(?:[-*+]|\d+[.)])(?:\s+\[[ xX]\])?$|([-*_])(?:\s*\1){2,}$)/.test(entry)
})
if (!hasEntries) {
  console.error('Add release notes to the Unreleased section in CHANGELOG.md.')
  process.exit(1)
}

writeFileSync(notes, `${body}\n`)
execFileSync('npm', ['version', level, '--no-git-tag-version'], { stdio: ['ignore', 'ignore', 'inherit'] })
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const tag = `v${version}`
const date = new Date().toISOString().slice(0, 10)
const newline = source.includes('\r\n') ? '\r\n' : '\n'
const section = ['## Unreleased', '', `## ${tag} - ${date}`, '', body, ''].join(newline)
const rest = next ? `${newline}${source.slice(next.index)}` : ''
writeFileSync(changelog, source.slice(0, unreleased.index) + section + rest)
console.log(tag)
NODE
)

npm run check-version
git add -- package.json package-lock.json CHANGELOG.md
git commit -m "Release $TAG"
git tag -a "$TAG" -m "Release $TAG"
git push --atomic origin main "refs/tags/$TAG"

gh release create "$TAG" --repo "$REPO" --verify-tag --latest --title "SD APPS $TAG" --notes-file "$NOTES"
GH_REPO="$REPO" npm run check-version -- --release
