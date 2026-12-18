/* What changed in each version, read from CHANGELOG.md at build time, so the app, GitHub and the
   changelog always say the same. No imports: vite.config.ts and the release checks use it too. */

export type UpdateApp = 'brain' | 'body'
export type UpdateType = 'security' | 'features' | 'fixes'
export type Update = { version: string; date: string; types: UpdateType[] } & Record<UpdateApp, string[]>

const TYPES: Record<string, UpdateType> = { 'security': 'security', 'new features': 'features', 'fixes': 'fixes' }
const APPS: Record<string, UpdateApp[]> = { 'SDSB': ['brain'], 'SDBT': ['body'], 'SDSB and SDBT': ['brain', 'body'] }

/**
 * Every section needs a "Type:" line (New features, Security, Fixes, or several with commas) and
 * its bullets under an app heading. Anything else stops the build, so nobody sees a broken window.
 */
export function parseChangelog(source: string): { unreleased: Update; releases: Update[] } {
  const all: Update[] = []
  let now: Update | undefined
  let apps: UpdateApp[] | undefined
  const wrong = (why: string): never => { throw new Error(`CHANGELOG.md, ${now?.version || 'Unreleased'}: ${why}`) }
  const finish = () => {
    if (!now) return
    const lines = now.brain.length + now.body.length
    if (lines && !now.types.length) wrong('add a line such as "Type: New features".')
    if (!lines && (now.types.length || now.version)) wrong('add what changed under an app heading.')
    all.push(now)
  }
  for (const line of source.split(/\r?\n/).map((l) => l.trim())) {
    const section = /^## (?:Unreleased|v(\d+\.\d+\.\d+) - (\d{4}-\d\d-\d\d))$/.exec(line)
    if (section) {
      finish()
      now = { version: section[1] ?? '', date: section[2] ?? '', types: [], brain: [], body: [] }
      apps = undefined
    } else if (!line || !now) continue
    else if (line.startsWith('Type: ')) {
      for (const word of line.slice(6).split(',')) now.types.push(TYPES[word.trim().toLowerCase()] ?? wrong(`"${word.trim()}" isn't a type.`))
    } else if (line.startsWith('### ')) apps = APPS[line.slice(4)] ?? wrong(`"${line.slice(4)}" isn't an app.`)
    else if (line.startsWith('- ') && apps) for (const app of apps) now[app].push(line.slice(2))
    else wrong(`can't read "${line}".`)
  }
  finish()
  const [unreleased, ...releases] = all
  if (!unreleased || unreleased.version) throw new Error('CHANGELOG.md must start with an Unreleased section.')
  return { unreleased, releases }
}

/** Newer is positive. */
export function compareVersions(a: string, b: string): number {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number))
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}

export type News = { version: string; date: string; types: UpdateType[]; lines: string[] }

/**
 * What to tell someone who last saw `seen`: everything since then, newest first. Small fixes alone
 * stay quiet, and so does an update that changed nothing in this app.
 * `seen` is null on a device from before this window existed: only the running version is news there.
 */
export function newsSince(releases: Update[], app: UpdateApp, seen: string | null): News | null {
  const recent = seen === null ? releases.slice(0, 1) : releases.filter((r) => compareVersions(r.version, seen) > 0)
  const worth = recent.filter((r) => r[app].length && r.types.some((t) => t !== 'fixes'))
  if (!worth.length) return null
  return {
    version: worth[0].version,
    date: worth[0].date,
    types: (['security', 'features'] as const).filter((t) => worth.some((r) => r.types.includes(t))),
    lines: worth.flatMap((r) => r[app]),
  }
}
