import { BodyStore } from '@/body/store'
import { syncOnce, type ServerRow } from '@/body/sync'
import { check } from './check'

const memory = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v) } })
/** Two devices share an account but not storage. */
const device = (name: string) => {
  const own = new Map<string, string>()
  return { use: () => { memory.clear(); own.forEach((v, k) => memory.set(k, v)) }, keep: () => { own.clear(); memory.forEach((v, k) => own.set(k, v)) }, name }
}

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

const phone = device('phone')
const laptop = device('laptop')
phone.use()
let p = new BodyStore('u')
p.put('sleep', 's', night(6))
down = true
check('offline: the sync fails', await sync(p).then(() => false, () => true))
check('and the record is still waiting', p.hasUnsent())
down = false
await sync(p)
check('back online: it goes out', [p.hasUnsent(), rows.size], [false, 1])
phone.keep()

laptop.use()
const l = new BodyStore('u')
await sync(l)
check('another device receives it', l.all('sleep').map((s) => s.hours), [6])
await pause()
l.put('sleep', 's', night(8))
await sync(l)
laptop.keep()

phone.use()
p = new BodyStore('u')
await sync(p)
check('an edit travels back', p.all('sleep').map((s) => s.hours), [8])
await pause()
p.remove('sleep', 's')
await sync(p)
phone.keep()
laptop.use()
const l2 = new BodyStore('u')
await sync(l2)
check('so does a delete', l2.all('sleep'), [])

l2.put('sleep', 'b', night(7))
const file = JSON.parse(JSON.stringify(l2.backup())) as unknown
memory.clear()
const fresh = new BodyStore('u')
fresh.restore(file)
check('a backup file brings everything back', fresh.all('sleep').map((s) => s.hours), [7])
await pause()
fresh.put('sleep', 'b', night(5))
fresh.restore(file)
check('restoring never replaces something newer', fresh.all('sleep').map((s) => s.hours), [5])
check('a wrong file is refused', (() => { try { fresh.restore({ hello: 1 }); return false } catch { return true } })())

const pageStore = new BodyStore('paged')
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

const flaky = new BodyStore('flaky')
const write = localStorage.setItem
localStorage.setItem = (key, value) => {
  if (key === 'sdbt:flaky:sleep') throw new Error('full')
  write(key, value)
}
const pulled: Required<ServerRow>[] = [
  { kind: 'sleep', id: 's', data: night(7), deleted: false, updated_at: '2026-12-18T12:00:00Z', seq: 1 },
  { kind: 'review', id: 'r', data: { weekStart: '2026-12-14', suggestions: [] }, deleted: false, updated_at: '2026-12-18T12:00:00Z', seq: 2 },
]
try { flaky.receive(pulled) } catch { /* A failed batch must be retried. */ }
check('one successful table cannot advance the cursor past a failed table', [flaky.cursor, flaky.all('sleep')], [0, []])
localStorage.setItem = write
flaky.receive(pulled)
check('after a retry all rows are saved and the cursor advances', [flaky.cursor, flaky.all('sleep').length, flaky.all('review').length], [2, 1, 1])

const conflict = new BodyStore('conflict')
conflict.put('sleep', 's', night(7))
const canonical = (async (_url: string, init: RequestInit = {}) => Response.json(init.method === 'POST' ? [
  { kind: 'sleep', id: 's', data: night(9), deleted: false, updated_at: '2026-12-18T12:00:00Z', seq: 1 },
] : [])) as typeof fetch
await syncOnce(conflict, 'http://x', async () => 't', canonical)
check('the server winner replaces the submitted revision even if its timestamp is lower', conflict.all('sleep')[0].hours, 9)

const lap = new BodyStore('race')
lap.put('sleep', 's', night(6))
let upload = 0
const editInFlight = (async (_url: string, init: RequestInit = {}) => {
  if (init.method !== 'POST') return Response.json([])
  const [row] = (JSON.parse(init.body as string) as { p_rows: ServerRow[] }).p_rows
  if (++upload === 1) new BodyStore('race').put('sleep', 's', night(8))
  return Response.json([{ ...row, seq: upload }])
}) as typeof fetch
await syncOnce(lap, 'http://x', async () => 't', editInFlight)
check('an edit made in another tab during upload is sent as a new revision', [lap.all('sleep')[0].hours, lap.hasUnsent(), upload], [8, false, 2])

const matchingClock = new BodyStore('equal-clock')
matchingClock.put('sleep', 's', night(6))
const submitted = matchingClock.unsent(1)
const diskKey = 'sdbt:equal-clock:sleep'
const disk = JSON.parse(memory.get(diskKey)!)
disk.s.data = night(8)
memory.set(diskKey, JSON.stringify(disk))
matchingClock.markSent(submitted)
check('an acknowledgement cannot clear a different payload at the same timestamp',
  [matchingClock.all('sleep')[0].hours, matchingClock.hasUnsent()], [8, true])
