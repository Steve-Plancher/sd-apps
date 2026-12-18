import type { BodyDb, Row, StoredRow } from '@/body/db'
import { KINDS, type Kind } from '@/body/types'

const keyFor = (userId: string, kind: Kind) => `sdbt:${userId}:${kind}`
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

export const validRow = (row: unknown): row is Row =>
  object(row) && typeof row.id === 'string' && row.id.length > 0 && row.id.length <= 80 &&
  typeof row.updatedAt === 'string' && Number.isFinite(Date.parse(row.updatedAt)) && object(row.data)

/** Short fingerprint (FNV-1a) that shows whether a saved list changed since it was copied. */
function fingerprint(text: string) {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
  return `${text.length}:${(hash >>> 0).toString(36)}`
}

/**
 * Copy what the localStorage version saved into the database. The originals are only
 * read, never changed or deleted. It runs at every start and skips lists it has already
 * copied, so edits made by going back to the older version are picked up too: the newer
 * copy of each record wins. Returns true when some of the old data could not be read.
 */
export async function copyFromLocalStorage(db: BodyDb, userId: string): Promise<boolean> {
  let damaged = false
  const lists: { kind: Kind; mark: string; rows: StoredRow[] }[] = []
  const marks = new Map((await db.meta.toArray()).map(({ key, value }) => [key, value]))

  for (const kind of KINDS) {
    const raw = localStorage.getItem(keyFor(userId, kind))
    if (raw === null) continue
    const mark = fingerprint(raw)
    if (marks.get(`copied:${kind}`) === mark) continue
    let parsed: unknown
    try { parsed = JSON.parse(raw) } catch { /* counted as damaged below */ }
    const entries = object(parsed) ? Object.entries(parsed) : []
    const rows = entries.flatMap(([id, row]) => validRow(row) && row.id === id
      ? [{ ...row, kind, updatedAt: new Date(row.updatedAt).toISOString(), dirty: Boolean(row.dirty) }] : [])
    if (!object(parsed) || rows.length !== entries.length) damaged = true
    lists.push({ kind, mark, rows })
  }
  if (!lists.length) return false

  const cursor = Number(localStorage.getItem(`sdbt:${userId}:cursor`))
  // All or nothing: if anything fails, nothing is marked as copied and the next start tries again.
  await db.transaction('rw', db.records, db.meta, async () => {
    for (const { kind, mark, rows } of lists) {
      const mine = await db.records.bulkGet(rows.map((row) => [kind, row.id] as [Kind, string]))
      await db.records.bulkPut(rows.filter((row, i) => !mine[i] || mine[i].updatedAt < row.updatedAt))
      await db.meta.put({ key: `copied:${kind}`, value: mark })
    }
    // With damaged data the place in the sync is not trusted, so everything is fetched again.
    if (!marks.has('cursor') && !damaged && Number.isSafeInteger(cursor) && cursor > 0) {
      await db.meta.put({ key: 'cursor', value: cursor })
    }
  })
  return damaged
}
