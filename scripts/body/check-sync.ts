import { BodyStore } from '@/body/store'
import { syncOnce, type ServerRow } from '@/body/sync'
import { check } from './check'
import { device } from './fake-device'

const rows = new Map<string, Required<ServerRow>>()
let seq = 0
let down = false
const server = (async (url: string, init: RequestInit = {}) => {
  if (down) throw new Error('offline')
  if (init.method === 'POST') {
    const accepted = []
    for (const r of (JSON.parse(init.body as string) as { p_rows: ServerRow[] }).p_rows) {
      const old = rows.get(`${r.kind}/${r.id}`)
      if (!old || old.updated_at < r.updated_at) rows.set(`${r.kind}/${r.id}`, { ...r, seq: ++seq })
      accepted.push(rows.get(`${r.kind}/${r.id}`))
    }
    return Response.json(accepted)
  }
  const after = Number(/seq=gt\.(\d+)/.exec(url)![1])
  return new Response(JSON.stringify([...rows.values()].filter((r) => r.seq > after).sort((a, b) => a.seq - b.seq)))
}) as typeof fetch
const sync = (s: BodyStore) => syncOnce(s, 'http://x', async () => 't', server)
const night = (hours: number) => ({ date: '2026-12-18', hours, quality: 3 as const })
const pause = () => new Promise((r) => setTimeout(r, 5))

const phone = device()
const laptop = device()
phone.use()
let p = await BodyStore.open('u')
await p.put('sleep', 's', night(6))
down = true
check('offline: the sync fails', await sync(p).then(() => false, () => true))
check('and the record is still waiting', p.hasUnsent())
down = false
await sync(p)
check('back online: it goes out', [p.hasUnsent(), rows.size], [false, 1])

laptop.use()
const l = await BodyStore.open('u')
await sync(l)
check('another device receives it', l.all('sleep').map((s) => s.hours), [6])
await pause()
await l.put('sleep', 's', night(8))
await sync(l)

phone.use()
p = await BodyStore.open('u')
await sync(p)
check('an edit travels back', p.all('sleep').map((s) => s.hours), [8])
await pause()
await p.remove('sleep', 's')
check('deleting a live record keeps only an empty payload locally and in uploads',
  [(await p.backup()).records.sleep[0].data, (await p.unsent(10))[0].data], [{}, {}])
await sync(p)
laptop.use()
const l2 = await BodyStore.open('u')
await sync(l2)
check('so does a delete', l2.all('sleep'), [])

await l2.put('sleep', 'b', night(7))
const file = JSON.parse(JSON.stringify(await l2.backup())) as unknown
device().use()
const fresh = await BodyStore.open('u')
await fresh.restorePreview(await fresh.previewRestore(file))
check('a backup file brings everything back', fresh.all('sleep').map((s) => s.hours), [7])
await pause()
await fresh.put('sleep', 'b', night(5))
await fresh.restorePreview(await fresh.previewRestore(file))
check('restoring never replaces something newer', fresh.all('sleep').map((s) => s.hours), [5])
check('a wrong file is refused', await fresh.previewRestore({ hello: 1 }).then(() => false, () => true))

const old = await BodyStore.open('legacy-tombstone')
await old.db.records.put({ kind: 'sleep', id: 'old', updatedAt: '2026-12-01T00:00:00.000Z', deleted: true, dirty: false, data: night(8) })
old.close()
const cleaned = await BodyStore.open('legacy-tombstone')
const [scrubbed] = await cleaned.unsent(10)
check('an old IndexedDB tombstone is emptied and re-queued with a newer revision',
  [scrubbed.data, scrubbed.deleted, scrubbed.updated_at > '2026-12-01T00:00:00.000Z'], [{}, true, true])
await cleaned.markSent([scrubbed])
cleaned.close()
const reopened = await BodyStore.open('legacy-tombstone')
check('an acknowledged cleanup stays clean across restarts', [await reopened.unsent(10), (await reopened.backup()).records.sleep[0].data], [[], {}])

const pageStore = await BodyStore.open('paged')
let requests = 0
const paged = (async (url: string) => {
  requests++
  const after = Number(/seq=gt\.(\d+)/.exec(url)?.[1] ?? 0)
  return Response.json(Array.from({ length: 3 }, (_, i): Required<ServerRow> => ({
    kind: 'sleep', id: String(i), data: night(5 + i), deleted: false, updated_at: '2026-12-18T12:00:00Z', seq: i + 1,
  })).filter((row) => row.seq > after).slice(0, 2))
}) as typeof fetch
await syncOnce(pageStore, 'http://x', async () => 't', paged)
check('pulls every page even when the API caps the page size', [pageStore.all('sleep').length, requests], [3, 3])

const flaky = await BodyStore.open('flaky')
const full = (key: unknown) => { if (String(key).startsWith('sleep')) throw new Error('full') }
flaky.db.records.hook('creating', full)
const pulled: Required<ServerRow>[] = [
  { kind: 'sleep', id: 's', data: night(7), deleted: false, updated_at: '2026-12-18T12:00:00Z', seq: 1 },
  { kind: 'review', id: 'r', data: { weekStart: '2026-12-14', suggestions: [] }, deleted: false, updated_at: '2026-12-18T12:00:00Z', seq: 2 },
]
try { await flaky.receive(pulled) } catch { /* A failed batch must be retried. */ }
check('one successful table cannot advance the cursor past a failed table', [flaky.cursor, flaky.all('sleep')], [0, []])
check('nor leave half of it saved', flaky.all('review'), [])
flaky.db.records.hook('creating').unsubscribe(full)
await flaky.receive(pulled)
check('after a retry all rows are saved and the cursor advances', [flaky.cursor, flaky.all('sleep').length, flaky.all('review').length], [2, 1, 1])

const conflict = await BodyStore.open('conflict')
await conflict.put('sleep', 's', night(7))
const canonical = (async (_url: string, init: RequestInit = {}) => Response.json(init.method === 'POST' ? [
  { kind: 'sleep', id: 's', data: night(9), deleted: false, updated_at: '2026-12-18T12:00:00Z', seq: 1 },
] : [])) as typeof fetch
await syncOnce(conflict, 'http://x', async () => 't', canonical)
check('the server winner replaces the submitted revision even if its timestamp is lower', conflict.all('sleep')[0].hours, 9)

const lap = await BodyStore.open('race')
await lap.put('sleep', 's', night(6))
let upload = 0
const editInFlight = (async (_url: string, init: RequestInit = {}) => {
  if (init.method !== 'POST') return Response.json([])
  const [row] = (JSON.parse(init.body as string) as { p_rows: ServerRow[] }).p_rows
  if (++upload === 1) await (await BodyStore.open('race')).put('sleep', 's', night(8))
  return Response.json([{ ...row, seq: upload }])
}) as typeof fetch
await syncOnce(lap, 'http://x', async () => 't', editInFlight)
check('an edit made in another tab during upload is sent as a new revision', [lap.all('sleep')[0].hours, lap.hasUnsent(), upload], [8, false, 2])

const matchingClock = await BodyStore.open('equal-clock')
await matchingClock.put('sleep', 's', night(6))
const submitted = await matchingClock.unsent(1)
const row = await matchingClock.db.records.get(['sleep', 's'])
await matchingClock.db.records.put({ ...row!, data: night(8) })
await matchingClock.markSent(submitted)
await matchingClock.latest('sleep')
check('an acknowledgement cannot clear a different payload at the same timestamp',
  [matchingClock.all('sleep')[0].hours, matchingClock.hasUnsent()], [8, true])
process.exit()
