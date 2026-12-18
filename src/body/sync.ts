import type { BodyStore } from '@/body/store'
import type { Kind } from '@/body/types'

export type ServerRow = { kind: Kind; id: string; data: unknown; deleted: boolean; updated_at: string; seq?: number }
export type SyncState = 'off' | 'syncing' | 'saved' | 'waiting'

const PAGE = 500
/** Re-read a little before the last point seen, in case two devices saved at the same moment. */
const OVERLAP = 20

/** Address of Body's own API. Unset until the server part is installed; then everything stays on the device. */
export const bodyApiUrl = (import.meta.env?.VITE_BODY_API_URL as string | undefined)?.replace(/\/$/, '')

/** Send what the server hasn't seen, then fetch what this device hasn't. */
export async function syncOnce(store: BodyStore, url: string, getToken: () => Promise<string>, get = fetch) {
  const call = async (path: string, init: RequestInit = {}) => {
    const res = await get(`${url}/${path}`, {
      ...init, headers: { authorization: `Bearer ${await getToken()}`, 'content-type': 'application/json', ...init.headers },
      signal: AbortSignal.timeout(20000),
    })
    if (!res.ok) throw new Error(`sync failed (${res.status})`)
    return res
  }
  for (let rows = store.unsent(PAGE); rows.length; rows = store.unsent(PAGE)) {
    await call('records?on_conflict=user_id,kind,id', {
      method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows),
    })
    store.markSent(rows)
  }
  for (;;) {
    const after = store.cursor
    const res = await call(`records?select=kind,id,data,deleted,updated_at,seq&seq=gt.${Math.max(0, after - OVERLAP)}&order=seq&limit=${PAGE}`)
    const rows = (await res.json()) as Required<ServerRow>[]
    store.receive(rows)
    if (rows.length < PAGE || store.cursor === after) return
  }
}

/** Sync on start, after changes, on reconnecting and on coming back to the app. Returns a stop function. */
export function startSync(store: BodyStore, url: string, getToken: () => Promise<string>, onState: (s: SyncState) => void) {
  let running = false
  let again = false
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let wait = 5000

  const run = async () => {
    clearTimeout(timer)
    if (stopped) return
    if (running) {
      again = true
      return
    }
    running = true
    onState('syncing')
    try {
      await syncOnce(store, url, getToken)
      wait = 5000
      if (!stopped) onState('saved')
    } catch {
      // Nothing is lost: unsent records stay marked and go out next time.
      if (!stopped) onState('waiting')
      timer = setTimeout(run, wait)
      wait = Math.min(wait * 2, 300000)
    }
    running = false
    if (again) {
      again = false
      void run()
    }
  }
  const soon = () => {
    if (!store.hasUnsent()) return
    clearTimeout(timer)
    timer = setTimeout(run, 1500)
  }
  const onVisible = () => document.visibilityState === 'visible' && void run()
  const unsubscribe = store.subscribe(soon)
  window.addEventListener('online', run)
  document.addEventListener('visibilitychange', onVisible)
  void run()
  return () => {
    stopped = true
    clearTimeout(timer)
    unsubscribe()
    window.removeEventListener('online', run)
    document.removeEventListener('visibilitychange', onVisible)
  }
}
