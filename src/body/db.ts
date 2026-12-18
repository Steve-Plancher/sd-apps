import { Dexie, type Table } from 'dexie'
import type { Kind } from '@/body/types'

/** One saved record. The same fields the localStorage version kept, plus its kind for the key. */
export type Row = { id: string; updatedAt: string; dirty: boolean; deleted?: true; data: unknown }
export type StoredRow = Row & { kind: Kind }
export type Meta = { key: string; value: string | number }

export type BodyDb = Dexie & {
  records: Table<StoredRow, [Kind, string]>
  meta: Table<Meta, string>
}

/** Each account has a database of its own, so one can never read another's records. */
export function bodyDb(userId: string): BodyDb {
  const db = new Dexie(`sdbt:${userId}`) as BodyDb
  db.version(1).stores({ records: '[kind+id]', meta: 'key' })
  return db
}
