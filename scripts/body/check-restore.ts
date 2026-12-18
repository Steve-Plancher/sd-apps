import { BodyStore } from '@/body/store'
import { backupRow, fitsRecordData, readBackupFile } from '@/body/lib/valid-record'
import { syncOnce, type ServerRow } from '@/body/sync'
import type { Kind, Records } from '@/body/types'
import { check } from './check'
import './fake-device'

const date = '2026-12-17'
const at = date + 'T00:00:00.000Z'
const now = Date.parse(at) + 1000
const row = (id: string, data: unknown, extra: object = {}) => ({ id, data, dirty: false, updatedAt: at, ...extra })
const item = { exerciseId: 'leg-press', sets: 1, reps: 8 }
const food = { name: 'Apple', portion: 'one', calories: 80, protein: null, estimated: false }
const records: Records = {
  profile: { goal: 'habit', goalNote: '', weeklyTarget: 3, likelyDays: [1, 3, 5], likelyTime: '10:00', birthday: '1990-02-20',
    gender: '', bodyModel: 'male', heightCm: 170, weightUnit: 'lb', lengthUnit: 'in', safetyFlag: false, completedAt: at },
  routine: { name: 'Starter', items: [item], warmupMinutes: 5, short: { items: [], warmupMinutes: 3 }, source: 'starter', active: true },
  workout: { name: 'Starter', date, routineId: 'r', kind: 'full', warmupDone: true, warmupMinutes: 5, items: [item],
    startedAt: at, finishedAt: null, feel: null, sets: [{ id: 's', exerciseId: 'leg-press', unit: 'lb', reps: 8, weight: null, repsLeft: null, at }] },
  reading: { date, site: 'weight', value: 120, unit: 'lb' },
  sleep: { date, hours: 8, quality: 4 },
  meal: { date, name: 'Snack', at, source: 'manual', items: [food] },
  savedMeal: { name: 'Snack', items: [food] },
  supplement: { date, name: 'Vitamin', amount: 'one' },
  review: { weekStart: '2026-12-14', reason: null, note: '', reasonDone: true,
    suggestions: [{ exerciseId: 'leg-press', from: 10, to: 15, unit: 'lb', why: 'ready', action: 'increase', decision: null, decidedAt: null }] },
}
const bad: Record<Kind, object> = {
  profile: { likelyDays: [7] }, routine: { short: { items: [{}] } }, workout: { sets: [{ ...records.workout.sets[0], unit: false }] },
  reading: { date: 5 }, sleep: { date: '2026-02-30' }, meal: { items: [{ ...food, protein: '10' }] },
  savedMeal: { name: {} }, supplement: { amount: 2 }, review: { suggestions: [{}] },
}

for (const kind of Object.keys(records) as Kind[]) {
  check(`${kind} can be restored`, !!backupRow(kind, row('x', records[kind]), now))
  check(`${kind} rejects malformed fields`, backupRow(kind, row('x', { ...records[kind], ...bad[kind] }), now), null)
}
check('restores older records with fields the app already treats as optional',
  [
    backupRow('workout', row('x', JSON.parse(JSON.stringify({ ...records.workout, sets: undefined, items: undefined }))), now),
    backupRow('sleep', row('x', { date, hours: 7 }), now),
    backupRow('profile', row('x', { ...records.profile, completedAt: date }), now),
    backupRow('meal', row('x', { date, name: 'Snack', items: [food], source: 'manual' }), now),
  ].map(Boolean), [true, true, true, true])
check('rejects corrupt deletion markers and bad timestamps',
  [
    row('x', records.sleep, { deleted: 'true' }),
    row('x', records.sleep, { updatedAt: '2026-02-30T00:00:00.000Z' }),
    row('x', records.sleep, { updatedAt: '0001-01-01T00:00:00+15:00' }),
    row('x', records.sleep, { updatedAt: new Date(now + 300_001).toISOString() }),
  ].map((value) => backupRow('sleep', value, now)), [null, null, null, null])
check('validates timestamps inside records', backupRow('meal',
  row('x', { ...records.meal, at: new Date(now + 300_001).toISOString() }), now), null)
check('rejects data too large in UTF-8 or in JSONB',
  [fitsRecordData({ text: '🌻'.repeat(17_000) }), fitsRecordData({ values: Array(20_000).fill(null) })], [false, false])
check('rejects characters JSONB cannot store', [fitsRecordData({ text: '\u0000' }), fitsRecordData({ text: '\ud800' })], [false, false])
check('the file size is checked before reading', await readBackupFile({ size: 20_000_001, text: async () => { throw new Error('read') } }),
  { tooLarge: true })
check('the file size limit is inclusive', await readBackupFile({ size: 20_000_000, text: async () => '{}' }),
  { tooLarge: false, data: {} })

const store = await BodyStore.open('restore')
await store.db.records.put({ kind: 'sleep', ...row('remove', records.sleep, { updatedAt: '2026-12-01T00:00:00.000Z' }) })
const file = { app: 'sdbt', version: 1, records: {
  sleep: [
    row('good', records.sleep),
    row('same', records.sleep),
    row('same', { ...records.sleep, hours: 7 }, { updatedAt: date + 'T01:00:00.000Z' }),
    row('remove', records.sleep, { deleted: true }),
    row('huge', { ...records.sleep, extras: '🌻'.repeat(17_000) }),
    row('bad', { ...records.sleep, date: 'bad' }),
  ],
} }
const preview = await store.previewRestore(file)
check('preview counts effective changes and bad rows without writes',
  [preview.added, preview.removed, preview.skipped, await store.db.records.count()], [2, 1, 2, 1])
await store.put('sleep', 'same', { ...records.sleep, hours: 5 })
check('restore applies the confirmed rows and preserves a newer edit', await store.restorePreview(preview), 2)
const absentDelete = await store.previewRestore({ ...file, records: {
  sleep: [row('arrived', {}, { deleted: true })],
} })
await store.receive([{ kind: 'sleep', id: 'arrived', data: records.sleep, updated_at: '2026-12-01T00:00:00.000Z', deleted: false, seq: 1 }])
check('restore cannot remove a live record that arrived after confirmation was shown',
  [absentDelete.removed, await store.restorePreview(absentDelete), store.all('sleep').some((r) => r.id === 'arrived')], [0, 0, true])
const posted: ServerRow[] = []
await syncOnce(store, 'http://example.test', async () => 'token', (async (_url, init) => {
  if (init?.method !== 'POST') return Response.json([])
  posted.push(...JSON.parse(String(init.body)).p_rows)
  return Response.json(posted)
}) as typeof fetch)
check('good rows sync together and deletion contents are gone',
  [posted.map((r) => r.id), posted.find((r) => r.deleted)?.data, store.all('sleep').map((r) => r.hours)],
  [['good', 'remove', 'same'], {}, [5, 8, 8]])
store.close()
