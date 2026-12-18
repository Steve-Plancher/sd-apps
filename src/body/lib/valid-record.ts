import type { Row } from '@/body/db'
import { TAPE_SITES, type Kind } from '@/body/types'

const BACKUP_MAX_BYTES = 20_000_000

export async function readBackupFile(file: Pick<File, 'size' | 'text'>) {
  if (file.size > BACKUP_MAX_BYTES) return { tooLarge: true } as const
  return { tooLarge: false, data: JSON.parse(await file.text()) as unknown } as const
}
const FUTURE_MS = 5 * 60_000
const DATA_LIMIT = 65_536
const encoder = new TextEncoder()
const unsafeText = (value: string) => value.includes('\0') || /\p{Surrogate}/u.test(value)

export const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const text = (value: unknown) => typeof value === 'string'
const bool = (value: unknown) => typeof value === 'boolean'
const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0
const integer = (value: unknown) => number(value) && Number.isSafeInteger(value)
const oneOf = (value: unknown, choices: readonly unknown[]) => choices.includes(value)
const weightUnit = (value: unknown) => oneOf(value, ['lb', 'kg'])
const lengthUnit = (value: unknown) => oneOf(value, ['in', 'cm'])
const array = (value: unknown, item: (item: unknown) => boolean) => Array.isArray(value) && value.every(item)

function day(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function timestamp(value: unknown, latest: number): boolean {
  if (typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value) ||
    !day(value.slice(0, 10))) return false
  const time = Date.parse(value)
  return time >= Date.parse('0001-01-01T00:00:00Z') && time <= latest
}

const routineItem = (v: unknown) => object(v) && text(v.exerciseId) && integer(v.sets) && Number(v.sets) > 0 && integer(v.reps) && Number(v.reps) > 0
const foodItem = (v: unknown) => object(v) && text(v.name) && text(v.portion) &&
  (v.calories === null || number(v.calories)) && (v.protein === null || number(v.protein)) && bool(v.estimated)

// Older records can omit fields with defaults in the store's record view.
function fields(kind: Kind, d: Record<string, unknown>, latest: number) {
  switch (kind) {
    case 'profile':
      return oneOf(d.goal, ['habit', 'strength', 'muscle', 'fat_loss']) && text(d.goalNote) &&
        oneOf(d.weeklyTarget, [1, 2, 3, 4, 5, 6]) && array(d.likelyDays, (n) => oneOf(n, [0, 1, 2, 3, 4, 5, 6])) &&
        typeof d.likelyTime === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(d.likelyTime) &&
        day(d.birthday) && text(d.gender) && oneOf(d.bodyModel, ['male', 'female']) && number(d.heightCm) &&
        weightUnit(d.weightUnit) && lengthUnit(d.lengthUnit) && bool(d.safetyFlag) &&
        (d.completedAt === undefined || (day(d.completedAt) && Date.parse(String(d.completedAt)) <= latest) || timestamp(d.completedAt, latest))
    case 'routine':
      return text(d.name) && integer(d.warmupMinutes) &&
        (d.items === undefined || array(d.items, routineItem)) &&
        (d.short === undefined || (object(d.short) && (d.short.warmupMinutes === undefined || integer(d.short.warmupMinutes)) &&
          (d.short.items === undefined || array(d.short.items, routineItem)))) &&
        oneOf(d.source, ['starter', 'custom', 'ai']) && bool(d.active)
    case 'workout':
      return text(d.routineId) && text(d.name) && day(d.date) && oneOf(d.kind, [undefined, 'full', 'short']) &&
        timestamp(d.startedAt, latest) && (d.finishedAt === null || timestamp(d.finishedAt, latest)) &&
        bool(d.warmupDone) && integer(d.warmupMinutes) && (d.items === undefined || array(d.items, routineItem)) &&
        (d.sets === undefined || array(d.sets, (s) => object(s) && text(s.id) && text(s.exerciseId) &&
          (s.weight === null || number(s.weight)) && weightUnit(s.unit) && integer(s.reps) &&
          oneOf(s.repsLeft, [null, 0, 1, 2, 3, 4, 5]) && timestamp(s.at, latest))) &&
        oneOf(d.feel, [null, 'good', 'ok', 'rough'])
    case 'reading':
      return day(d.date) && number(d.value) && (d.site === 'weight' ? weightUnit(d.unit) : oneOf(d.site, TAPE_SITES) && lengthUnit(d.unit))
    case 'sleep':
      return day(d.date) && number(d.hours) && Number(d.hours) <= 24 && oneOf(d.quality, [undefined, 1, 2, 3, 4, 5])
    case 'meal':
      return text(d.name) && day(d.date) && (d.at === undefined || timestamp(d.at, latest)) &&
        (d.items === undefined || array(d.items, foodItem)) && oneOf(d.source, ['ai', 'manual', 'saved'])
    case 'savedMeal':
      return text(d.name) && (d.items === undefined || array(d.items, foodItem))
    case 'supplement':
      return text(d.name) && text(d.amount) && day(d.date)
    case 'review':
      return day(d.weekStart) && oneOf(d.reason, [null, 'tired', 'work', 'sick', 'sore', 'other']) &&
        text(d.note) && bool(d.reasonDone) &&
        (d.suggestions === undefined || array(d.suggestions, (s) => object(s) && text(s.exerciseId) &&
          oneOf(s.action, ['increase', 'hold', 'ease']) && number(s.from) && number(s.to) && weightUnit(s.unit) &&
          text(s.why) && oneOf(s.decision, [null, 'accepted', 'declined']) &&
          (s.decidedAt === null || timestamp(s.decidedAt, latest))))
  }
}

/** Bound PostgreSQL's uncompressed JSONB size, including entry headers and alignment. */
export function fitsRecordData(data: unknown): boolean {
  let remaining = DATA_LIMIT - 4
  function visit(value: unknown, depth: number): boolean {
    if (depth > 64 || (remaining -= 4) <= 0) return false
    if (typeof value === 'string') {
      if (unsafeText(value) || value.length >= remaining) return false
      remaining -= encoder.encode(value).byteLength
    } else if (typeof value === 'number') {
      if (!Number.isFinite(value)) return false
      remaining -= 32 // Numeric header, base-10000 digits and alignment.
    } else if (Array.isArray(value)) {
      remaining -= 7 // Container header and alignment.
      if (!value.every((item) => visit(item, depth + 1))) return false
    } else if (object(value)) {
      remaining -= 7
      for (const key of Object.keys(value)) {
        if (!visit(key, depth + 1) || !visit(value[key], depth + 1)) return false
      }
    } else if (value !== null && typeof value !== 'boolean') return false
    return remaining > 0
  }
  return object(data) && visit(data, 0)
}

export function validRecordId(id: unknown): id is string {
  return typeof id === 'string' && id.length > 0 && id.length <= 160 && !unsafeText(id) && [...id].length <= 80
}

export function backupRow(kind: Kind, value: unknown, now: number): Row | null {
  const latest = now + FUTURE_MS
  if (!object(value) || !validRecordId(value.id) || typeof value.updatedAt !== 'string' ||
      !timestamp(value.updatedAt, latest) || typeof value.dirty !== 'boolean' ||
      !oneOf(value.deleted, [undefined, true, false]) || !object(value.data) || !fitsRecordData(value.data)) return null
  const row = { id: value.id, updatedAt: new Date(value.updatedAt).toISOString(), dirty: true }
  if (value.deleted === true) return { ...row, deleted: true, data: {} }
  return fields(kind, value.data, latest) ? { ...row, data: value.data } : null
}
