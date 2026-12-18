import type { BodyDb, Row, StoredRow } from '@/body/db'
import { object, validRecordId } from '@/body/lib/valid-record'
import { KINDS, type Kind } from '@/body/types'

const keyFor = (userId: string, kind: Kind) => `sdbt:${userId}:${kind}`
const validRow = (row: unknown): row is Row =>
  object(row) && validRecordId(row.id) && typeof row.updatedAt === 'string' &&
  Number.isFinite(Date.parse(row.updatedAt)) && object(row.data)

export function scrubTombstone(row: StoredRow): StoredRow {
  if (!row.deleted || (object(row.data) && !Object.keys(row.data).length)) return row
  const { kind, id, updatedAt } = row
  return {
    kind, id, data: {}, deleted: true, dirty: true,
    updatedAt: new Date(Math.max(Date.now(), Date.parse(updatedAt) + 1)).toISOString(),
  }
}

/** Short fingerprint (FNV-1a) that shows whether a saved list changed since it was copied. */
function fingerprint(text: string) {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
  return `2:${text.length}:${(hash >>> 0).toString(36)}`
}

/**
 * Copy changed legacy lists into IndexedDB, keeping the newer copy of each
 * record. Clear deleted payloads from the retained legacy lists too.
 * Returns true when some of the old data could not be read.
 */
export async function copyFromLocalStorage(db: BodyDb, userId: string): Promise<boolean> {
  let damaged = false
  const lists: { kind: Kind; raw: string; cleaned: string; rows: StoredRow[] }[] = []
  const marks = new Map((await db.meta.toArray()).map(({ key, value }) => [key, value]))

  for (const kind of KINDS) {
    const raw = localStorage.getItem(keyFor(userId, kind))
    if (raw === null) continue
    if (marks.get(`copied:${kind}`) === fingerprint(raw)) continue
    let parsed: unknown
    try { parsed = JSON.parse(raw) } catch { /* counted as damaged below */ }
    const entries = object(parsed) ? Object.entries(parsed) : []
    let scrubbed = false
    const rows = entries.flatMap(([id, row]) => {
      if (!validRow(row) || row.id !== id) return []
      const saved: StoredRow = {
        kind, id, updatedAt: new Date(row.updatedAt).toISOString(), dirty: Boolean(row.dirty), data: row.data,
        ...(row.deleted === true && { deleted: true as const }),
      }
      if (saved.deleted && Object.keys(saved.data as object).length) {
        scrubbed = true
        Reflect.set(parsed as object, id, { id, updatedAt: saved.updatedAt, dirty: true, deleted: true, data: {} })
      }
      return [saved]
    })
    if (!object(parsed) || rows.length !== entries.length) damaged = true
    lists.push({ kind, raw, cleaned: scrubbed ? JSON.stringify(parsed) : raw, rows })
  }
  if (!lists.length) return false

  const cursor = Number(localStorage.getItem(`sdbt:${userId}:cursor`))
  // All or nothing: if anything fails, nothing is marked as copied and the next start tries again.
  await db.transaction('rw', db.records, db.meta, async () => {
    for (const { kind, cleaned, rows } of lists) {
      const mine = await db.records.bulkGet(rows.map((row) => [kind, row.id] as [Kind, string]))
      await db.records.bulkPut(rows.filter((row, i) => !mine[i] || mine[i].updatedAt < row.updatedAt).map(scrubTombstone))
      await db.meta.put({ key: `copied:${kind}`, value: fingerprint(cleaned) })
    }
    // With damaged data the place in the sync is not trusted, so everything is fetched again.
    if (!marks.has('cursor') && !damaged && Number.isSafeInteger(cursor) && cursor > 0) {
      await db.meta.put({ key: 'cursor', value: cursor })
    }
  })
  for (const { kind, raw, cleaned } of lists) {
    const key = keyFor(userId, kind)
    if (raw !== cleaned && localStorage.getItem(key) === raw) {
      try { localStorage.setItem(key, cleaned) } catch { /* Try the cleanup again on the next open. */ }
    }
  }
  return damaged
}
