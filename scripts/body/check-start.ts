import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { gettingStartedProgress, showGettingStarted } from '@/body/lib/getting-started'
import { BodyStore } from '@/body/store'
import { syncOnce, type ServerRow } from '@/body/sync'
import { KINDS, type Meal, type Profile, type Sleep } from '@/body/types'
import { check } from './check'
import { device, memory } from './fake-device'

const date = '2026-12-18'
const at = `${date}T12:00:00.000Z`
const now = Date.parse(at)
const period = 30 * 24 * 60 * 60 * 1000
const meal: Meal = { name: 'Lunch', date, at, items: [], source: 'manual' }
const night: Sleep = { date, hours: 7, quality: 4 }
const empty = { workouts: [], meals: [], sleep: [], readings: [] }
const fresh = gettingStartedProgress(empty)
const partial = gettingStartedProgress({ ...empty, workouts: [{ finishedAt: null }], meals: [meal], readings: [{ site: 'weight' }] })
const complete = gettingStartedProgress({ workouts: [{ finishedAt: at }], meals: [meal], sleep: [night], readings: [{ site: 'wrist' }] })
check('a new checklist is empty', fresh, { workout: false, meal: false, sleep: false, tape: false })
check('a meal counts but an open workout and weight do not', partial, { ...fresh, meal: true })
check('a finished workout, a meal, a night and any tape reading count', complete, { workout: true, meal: true, sleep: true, tape: true })
check('a completed checklist hides', showGettingStarted(at, null, complete, now), false)
check('the checklist is visible until setup is 30 days old',
  [showGettingStarted(at, null, fresh, now + period - 1), showGettingStarted(at, null, fresh, now + period)], [true, false])
check('missing, invalid and future completion times hide the checklist',
  [undefined, 'bad', new Date(now + 1).toISOString()].map((value) => showGettingStarted(value, null, fresh, now)), [false, false, false])
check('Hide lasts for this setup only', [showGettingStarted(at, at, fresh, now),
  showGettingStarted(new Date(now + 1).toISOString(), at, fresh, now + 1)], [false, true])

const account = '00000000-0000-4000-8000-00000000000a'
const otherAccount = '00000000-0000-4000-8000-00000000000b'
const legacyKey = `sdbt:${account}:sleep`
const draftKey = `sdbt:${account}:setup-draft-v3`
const otherKey = `sdbt:${otherAccount}:sleep`
const session = new Map<string, string>()
let lockedDraft = false
Object.assign(localStorage, { removeItem: (key: string) => memory.delete(key) })
Object.assign(globalThis, {
  sessionStorage: {
    getItem: (key: string) => session.get(key) ?? null,
    setItem: (key: string, value: string) => session.set(key, value),
    removeItem: (key: string) => {
      if (lockedDraft) throw new Error('blocked')
      session.delete(key)
    },
  },
})

const db = new PGlite()
await db.exec('create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;')
await db.exec(readFileSync('supabase/body/001_init.sql', 'utf8'))
const server = (async (url: string, init?: RequestInit) => db.transaction(async (tx) => {
  await tx.query('select set_config(\'request.jwt.claims\', $1, true)', [JSON.stringify({ sub: account })])
  await tx.exec('set local role authenticated')
  const { rows } = init?.method === 'POST'
    ? await tx.query('select * from sync_records($1)', [JSON.stringify(JSON.parse(String(init.body)).p_rows)])
    : await tx.query('select * from records where seq > $1 order by seq', [new URL(url).searchParams.get('seq')?.slice(3)])
  return Response.json(rows)
})) as typeof fetch
const sync = (store: BodyStore) => syncOnce(store, 'https://body.invalid', async () => 'token', server)

const profile: Profile = {
  goal: 'habit', goalNote: '', weeklyTarget: 2, likelyDays: [1, 4], likelyTime: '18:00', birthday: '1991-04-05',
  gender: '', bodyModel: 'male', heightCm: 180, weightUnit: 'lb', lengthUnit: 'in', safetyFlag: false, completedAt: at,
}
const oldRows: ServerRow[] = KINDS.map((kind) => ({
  kind, id: kind, data: kind === 'profile' ? profile : { date }, deleted: false, updated_at: at,
}))
await server('https://body.invalid', { method: 'POST', body: JSON.stringify({ p_rows: oldRows }) })

const first = device()
const second = device()
first.use()
const store = await BodyStore.open(account)
await sync(store)
const other = await BodyStore.open(otherAccount)
await other.put('sleep', 'sleep', night)
const photo = { id: 'photo', date, addedAt: at, image: new Blob(['photo']) }
await store.db.photos.put(photo)
await other.db.photos.put(photo)
second.use()
const remote = await BodyStore.open(account)
await sync(remote)
first.use()

memory.set(legacyKey, JSON.stringify({ old: { id: 'old', updatedAt: at, data: night, dirty: false } }))
memory.set(draftKey, 'local draft')
session.set(draftKey, 'session draft')
memory.set(otherKey, 'another account')
const before = (await store.backup()).records
let liveCount = -1
const stop = store.subscribe(() => { liveCount = KINDS.reduce((count, kind) => count + store.all(kind).length, 0) })

const failPhoto = () => { throw new Error('blocked') }
store.db.photos.hook('deleting', failPhoto)
check('a failed photo clear leaves records, photos and old copies in place',
  [await store.eraseAll(), (await store.backup()).records, await store.db.photos.count(), liveCount, memory.has(legacyKey)],
  [false, before, 1, KINDS.length, true])
check('a failed erase reports the save error', store.error, 'This device couldn’t save the last change. Try again.')
store.db.photos.hook('deleting').unsubscribe(failPhoto)

lockedDraft = true
check('a failed draft removal rolls back records, photos and removed copies',
  [await store.eraseAll(), (await store.backup()).records, await store.db.photos.count(), memory.has(legacyKey), memory.get(draftKey)],
  [false, before, 1, true, 'local draft'])
lockedDraft = false

check('erase empties all live kinds and photos and notifies listeners',
  [await store.eraseAll(), liveCount, await store.db.photos.count(), store.error], [true, 0, 0, null])
stop()
const pending = await store.unsent(100)
check('every live kind has a newer empty tombstone waiting to sync',
  [pending.map((row) => row.kind).sort(), pending.every((row) => row.deleted && row.updated_at > at && JSON.stringify(row.data) === '{}')],
  [[...KINDS].sort(), true])
check('erase clears this account’s old copies and both drafts', [memory.has(legacyKey), memory.has(draftKey), session.has(draftKey)], [false, false, false])
const reopened = await BodyStore.open(account)
check('opening the store again keeps all kinds empty', KINDS.every((kind) => reopened.all(kind).length === 0))
check('another account keeps its records, photos and old copies', [other.all('sleep')[0]?.hours, await other.db.photos.count(), memory.get(otherKey)],
  [night.hours, 1, 'another account'])

check('older server copies cannot bring erased records back',
  await store.receive(oldRows.map((row, i) => ({ ...row, seq: i + 1 }))), 0)
await sync(store)
await sync(remote)
check('the schema and sync pass empty tombstones to another device',
  [store.hasUnsent(), remote.hasUnsent(), KINDS.every((kind) => remote.all(kind).length === 0)], [false, false, true])
const newProfile = { ...profile, completedAt: new Date().toISOString() }
check('setup can save a new profile after the erase',
  [await store.put('profile', 'profile', newProfile), store.all('profile')[0]?.completedAt], [true, newProfile.completedAt])

for (const open of [store, other, remote, reopened]) open.close()
await db.close()
