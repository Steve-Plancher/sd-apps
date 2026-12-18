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
    for (const r of JSON.parse(init.body as string) as ServerRow[]) {
      const old = rows.get(`${r.kind}/${r.id}`)
      if (!old || old.updated_at < r.updated_at) rows.set(`${r.kind}/${r.id}`, { ...r, seq: ++seq })
    }
    return new Response(null, { status: 201 })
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
