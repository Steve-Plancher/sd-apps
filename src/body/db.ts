import { Dexie, type Table } from 'dexie'
import type { Kind } from '@/body/types'
import type { DayKey } from '@/lib/dates'

/** One saved record. The same fields the localStorage version kept, plus its kind for the key. */
export type Row = { id: string; updatedAt: string; dirty: boolean; deleted?: true; data: unknown }
export type StoredRow = Row & { kind: Kind }
export type Meta = { key: string; value: string | number }
/**
 * A progress photo. Photos are not records on purpose: sync and the backup file only
 * ever read `records`, so a photo has no way off this device.
 */
export type Photo = { id: string; date: DayKey; addedAt: string; image: Blob }

export type BodyDb = Dexie & {
  records: Table<StoredRow, [Kind, string]>
  meta: Table<Meta, string>
  photos: Table<Photo, string>
}

/** Each account has a database of its own, so one can never read another's records. */
export function bodyDb(userId: string): BodyDb {
  const db = new Dexie(`sdbt:${userId}`) as BodyDb
  db.version(1).stores({ records: '[kind+id]', meta: 'key' })
  db.version(2).stores({ photos: 'id, date' })
  return db
}
