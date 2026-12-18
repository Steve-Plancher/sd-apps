// Moving from the localStorage version to IndexedDB, without risking the original.
import { bodyDb } from '@/body/db'
import { BodyStore } from '@/body/store'
import { check } from './check'
import { device, memory } from './fake-device'

const row = (id: string, hours: number, updatedAt: string, extra: object = {}) =>
  ({ id, updatedAt, dirty: false, data: { date: '2026-12-01', hours, quality: 3 }, ...extra })
const list = (...rows: { id: string }[]) => JSON.stringify(Object.fromEntries(rows.map((r) => [r.id, r])))
const hours = (s: BodyStore) => Object.fromEntries(s.all('sleep').map((r) => [r.id, r.hours]).sort())
const at = (n: number) => `2026-12-01T10:00:0${n}.000Z`

memory.set('sdbt:a:sleep', list(row('n1', 7, at(1)), row('n2', 6, at(1), { dirty: true }), row('gone', 5, at(1), { deleted: true })))
memory.set('sdbt:a:profile', list({ id: 'profile', updatedAt: at(1), dirty: false, data: { goal: 'habit' } } as never))
memory.set('sdbt:a:cursor', '42')
memory.set('sdbt:b:sleep', list(row('theirs', 9, at(1))))
const before = new Map(memory)

let a = await BodyStore.open('a')
check('everything is copied', [hours(a), a.all('profile').length], [{ n1: 7, n2: 6 }, 1])
check('unsent changes are still unsent', (await a.unsent(10)).map((r) => r.id), ['gone', 'n2'])
check('a deleted record stays deleted, and its marker is kept', [hours(a).gone, (await a.backup()).records.sleep.find((r) => r.id === 'gone')?.deleted], [undefined, true])
check('syncing carries on from the same place', a.cursor, 42)
const original = JSON.parse(before.get('sdbt:a:sleep')!)
const retained = JSON.parse(memory.get('sdbt:a:sleep')!)
check('legacy deletion payload is cleaned and all other legacy records stay intact',
  [retained.gone.data, retained.n1, retained.n2, memory.get('sdbt:a:profile')],
  [{}, original.n1, original.n2, before.get('sdbt:a:profile')])
check('the legacy tombstone is queued with an empty payload',
  (await a.unsent(10)).find((r) => r.id === 'gone')?.data, {})
check('accounts stay apart', [hours(a).theirs, hours(await BodyStore.open('b'))], [undefined, { theirs: 9 }])

await a.put('sleep', 'n1', { date: '2026-12-01', hours: 8, quality: 4 })
await a.remove('sleep', 'n2')
a.close()
a = await BodyStore.open('a')
check('opening again never brings old values back', hours(a), { n1: 8 })
a.close()

// Someone goes back to the older version, edits there, and returns.
memory.set('sdbt:a:sleep', list(row('n1', 7, at(1)), row('n2', 6, at(1), { dirty: true }), row('n3', 4, '2099-01-01T00:00:00.000Z', { dirty: true })))
a = await BodyStore.open('a')
check('an edit made in the older version is picked up; newer ones here are kept', hours(a), { n1: 8, n3: 4 })
a.close()

// The copy stops half way: the browser closes, or the device is full.
device().use()
memory.set('sdbt:a:sleep', list(row('n1', 7, at(1)), row('n2', 6, at(1)), row('n3', 4, at(2))))
const broken = bodyDb('a')
const { copyFromLocalStorage } = await import('@/body/copy-local')
await broken.open()
let writes = 0
const full = () => { if (++writes > 2) throw new Error('full') }
broken.records.hook('creating', full)
check('an interrupted copy fails', await copyFromLocalStorage(broken, 'a').then(() => false, () => true))
check('and leaves nothing half done', [await broken.records.count(), await broken.meta.count()], [0, 0])
broken.close()
check('the next start copies it all', hours(await BodyStore.open('a')), { n1: 7, n2: 6, n3: 4 })

memory.set('sdbt:c:sleep', JSON.stringify({ ok: row('ok', 7, at(1)), bad: { id: 'bad' }, wrong: row('other', 1, at(1)) }))
memory.set('sdbt:c:cursor', '9')
let c = await BodyStore.open('c')
check('damaged records are skipped, good ones kept, and it says so', [hours(c), c.error !== null], [{ ok: 7 }, true])
check('after damage everything is fetched from the server again', c.cursor, 0)
c.close()
c = await BodyStore.open('c')
check('the notice appears once', c.error, null)
check('a new device with nothing saved starts empty', [(await BodyStore.open('new')).all('profile'), (await BodyStore.open('new')).error], [[], null])

// Backup files move both ways between the versions.
const file = JSON.parse(JSON.stringify(await c.backup())) as { records: Record<string, object[]> }
check('a backup has the same shape as before', Object.keys(file.records.sleep[0]).sort(), ['data', 'dirty', 'id', 'updatedAt'])
process.exit()
