import type { BodyStore } from '@/body/store'
import type { Kind } from '@/body/types'

export type ServerRow = { kind: Kind; id: string; data: unknown; deleted: boolean; updated_at: string; seq?: number }
export type SyncState = 'off' | 'syncing' | 'saved' | 'waiting'
type GetToken = (userId?: string, signal?: AbortSignal) => Promise<string>

const PAGE = 500

/** Address of Body's own API. Unset until the server part is installed. */
export const bodyApiUrl = (import.meta.env?.VITE_BODY_API_URL as string | undefined)?.replace(/\/$/, '')

export async function bodyRequest<T>(
  url: string, getToken: GetToken, init: RequestInit = {}, get = fetch, userId?: string,
): Promise<T> {
  const controller = new AbortController()
  const parent = init.signal
  parent?.throwIfAborted()
  const abort = () => controller.abort(parent?.reason)
  parent?.addEventListener('abort', abort, { once: true })
  const timeout = setTimeout(() => controller.abort(), 20_000)
  try {
    const headers = new Headers(init.headers)
    headers.set('authorization', `Bearer ${await getToken(userId, controller.signal)}`)
    headers.set('content-type', 'application/json')
    controller.signal.throwIfAborted()
    const res = await get(url, { ...init, headers, signal: controller.signal })
    const raw = await res.text()
    if (!res.ok) {
      let message: unknown
      try { message = JSON.parse(raw)?.message } catch { /* An upstream server can return plain text. */ }
      throw new Error(typeof message === 'string' ? message : `The server didn’t answer (${res.status}).`)
    }
    return (raw ? JSON.parse(raw) : null) as T
  } finally {
    clearTimeout(timeout)
    parent?.removeEventListener('abort', abort)
  }
}

/** Send what the server hasn't seen, then fetch what this device hasn't. */
export async function syncOnce(store: BodyStore, url: string, getToken: GetToken, get = fetch, signal?: AbortSignal) {
  const call = <T>(path: string, init: RequestInit = {}) =>
    bodyRequest<T>(`${url}/${path}`, getToken, { ...init, signal }, get, store.userId)

  for (let rows = await store.unsent(PAGE); rows.length; rows = await store.unsent(PAGE)) {
    const accepted = await call<ServerRow[]>('rpc/sync_records', {
      method: 'POST', body: JSON.stringify({ p_rows: rows }),
    })
    signal?.throwIfAborted()
    const keys = new Set(accepted.map((row) => JSON.stringify([row.kind, row.id])))
    if (!rows.every((row) => keys.has(JSON.stringify([row.kind, row.id])))) {
      throw new Error('The server did not confirm every record.')
    }
    await store.markSent(rows, accepted)
  }
  for (;;) {
    const after = store.cursor
    const rows = await call<Required<ServerRow>[]>(`records?select=kind,id,data,deleted,updated_at,seq&seq=gt.${after}&order=seq&limit=${PAGE}`)
    signal?.throwIfAborted()
    if (!rows.length) return
    if (!rows.every((row, i) => Number.isSafeInteger(row.seq) && row.seq > (i ? rows[i - 1].seq : after))) {
      throw new Error('The server returned an invalid sync cursor.')
    }
    await store.receive(rows)
  }
}

/** Sync on start, after edits, when online again and when returning to the app. */
export function startSync(store: BodyStore, url: string, getToken: GetToken, onState: (s: SyncState) => void) {
  const controller = new AbortController()
  let running = false
  let again = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let wait = 5000

  const schedule = (ms: number) => {
    clearTimeout(timer)
    timer = setTimeout(run, ms)
  }
  const run = async () => {
    clearTimeout(timer)
    if (controller.signal.aborted) return
    if (running) {
      again = true
      return
    }
    running = true
    onState('syncing')
    try {
      await syncOnce(store, url, getToken, fetch, controller.signal)
      if (controller.signal.aborted) return
      wait = 5000
      if (store.hasUnsent() || again) schedule(0)
      else onState('saved')
    } catch {
      if (controller.signal.aborted) return
      onState('waiting')
      schedule(wait)
      wait = Math.min(wait * 2, 300000)
    } finally {
      running = false
      again = false
    }
  }
  const soon = () => {
    if (!running && store.hasUnsent()) schedule(1500)
  }
  const onVisible = () => document.visibilityState === 'visible' && void run()
  const unsubscribe = store.subscribe(soon)
  window.addEventListener('online', run)
  document.addEventListener('visibilitychange', onVisible)
  void run()
  return () => {
    controller.abort()
    clearTimeout(timer)
    unsubscribe()
    window.removeEventListener('online', run)
    document.removeEventListener('visibilitychange', onVisible)
  }
}
