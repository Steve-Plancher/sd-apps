import { createContext, lazy, Suspense, useCallback, useContext, useState, useSyncExternalStore, type ReactNode } from 'react'
import { STARTER } from '@/body/data/starter'
import { dayKey } from '@/body/lib/week'
import type { ServerRow } from '@/body/sync'
import { KINDS, type Kind, type Rec, type Records } from '@/body/types'

type Row = { id: string; updatedAt: string; dirty: boolean; deleted?: true; data: unknown }
type Table = Record<string, Row>
const keyFor = (userId: string, kind: Kind) => `sdbt:${userId}:${kind}`
const SAVE_ERROR = 'This device couldn’t save the last change. Try again.'
const READ_ERROR = 'Saved records on this device couldn’t be read.'
const DAMAGED = 'Some saved data on this device could not be read. A copy was kept.'
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const validRow = (row: unknown): row is Row =>
  object(row) && typeof row.id === 'string' && row.id.length > 0 && row.id.length <= 80 &&
  typeof row.updatedAt === 'string' && Number.isFinite(Date.parse(row.updatedAt)) && object(row.data)

/** Defaults for records saved before these fields were present. Stored data is left intact. */
function recordView<K extends Kind>(kind: K, row: Row): Rec<K> {
  const data = row.data as Record<string, unknown>
  const defaults = viewDefaults(kind, data)
  return { ...data, ...defaults, id: row.id, updatedAt: row.updatedAt } as unknown as Rec<K>
}

function viewDefaults(kind: Kind, data: Record<string, unknown>) {
  const list = (value: unknown) => Array.isArray(value) ? value.filter(object) : []
  switch (kind) {
    case 'workout':
      return { items: list(data.items), sets: list(data.sets), kind: data.kind === 'short' ? 'short' : 'full' }
    case 'review':
      return { suggestions: list(data.suggestions) }
    case 'meal':
    case 'savedMeal':
      return { items: list(data.items) }
    case 'routine': {
      const short = object(data.short) ? data.short : STARTER.short
      return { items: list(data.items), short: { warmupMinutes: STARTER.short.warmupMinutes, ...short, items: list(short.items) } }
    }
    default:
      return {}
  }
}

/** Body records stay on this device, with a separate set of keys per account. */
export class BodyStore {
  private tables = new Map<Kind, { raw: string | null; rows: Table }>()
  private views = new Map<Kind, unknown[]>()
  private listeners = new Set<() => void>()
  readonly userId: string
  error: string | null = null

  constructor(userId: string) {
    this.userId = userId
    for (const kind of KINDS) this.latestTable(kind)
  }

  private read(kind: Kind): Table {
    const key = keyFor(this.userId, kind)
    const raw = localStorage.getItem(key)
    const cached = this.tables.get(kind)
    if (cached && raw === cached.raw) return cached.rows

    const rows: Table = Object.create(null)
    if (raw !== null) {
      let parsed: unknown
      try { parsed = JSON.parse(raw) } catch { /* Keep the original bytes below. */ }
      const entries = object(parsed) ? Object.entries(parsed) : []
      for (const [id, row] of entries) {
        if (validRow(row) && row.id === id) rows[id] = { ...row, updatedAt: new Date(row.updatedAt).toISOString() }
      }
      if (!object(parsed) || Object.keys(rows).length !== entries.length) {
        const copyKey = `${key}:damaged`
        const previous = localStorage.getItem(copyKey)
        if (previous !== raw) {
          if (previous !== null) localStorage.setItem(`${copyKey}-${Date.now()}`, previous)
          localStorage.setItem(copyKey, raw)
        }
        this.error = DAMAGED
      }
    }
    this.tables.set(kind, { raw, rows })
    this.views.delete(kind)
    return rows
  }

  private onStorage = (event: StorageEvent) => {
    const kinds = event.key === null ? KINDS : KINDS.filter((kind) => event.key === keyFor(this.userId, kind))
    if (!kinds.length) return
    for (const kind of kinds) this.latestTable(kind)
    this.changed()
  }

  subscribe = (fn: () => void) => {
    if (!this.listeners.size) {
      window.addEventListener('storage', this.onStorage)
      for (const kind of KINDS) this.latestTable(kind)
    }
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
      if (!this.listeners.size) window.removeEventListener('storage', this.onStorage)
    }
  }

  private changed() {
    for (const fn of this.listeners) fn()
  }

  private save(kind: Kind, rows: Table, dataChanged = true) {
    const raw = JSON.stringify(rows)
    localStorage.setItem(keyFor(this.userId, kind), raw)
    this.tables.set(kind, { raw, rows })
    if (dataChanged) this.views.delete(kind)
  }

  private edit<K extends Kind>(kind: K, id: string, change: (row?: Row) => Records[K] | 'delete' | null): boolean {
    try {
      const rows = this.read(kind)
      const row = Object.hasOwn(rows, id) ? rows[id] : undefined
      const data = change(row)
      if (data === null) return false
      const updatedAt = new Date(Math.max(Date.now(), row ? Date.parse(row.updatedAt) + 1 : 0)).toISOString()
      const next: Row = data === 'delete'
        ? { id, data: row?.data, updatedAt, dirty: true, deleted: true }
        : { id, updatedAt, dirty: true, data: withoutMetadata(data) }
      this.save(kind, { ...rows, [id]: next })
      this.error = null
      return true
    } catch {
      this.error = SAVE_ERROR
      return false
    } finally {
      this.changed()
    }
  }

  /** Live records of one kind. The array is stable until that kind changes. */
  all<K extends Kind>(kind: K): Rec<K>[] {
    if (!this.views.has(kind)) {
      const rows = Object.values(this.tables.get(kind)?.rows ?? {})
      this.views.set(kind, rows.filter((r) => !r.deleted).map((row) => recordView(kind, row)))
    }
    return this.views.get(kind) as Rec<K>[]
  }

  /** Read edits from another tab even if its storage event hasn't arrived yet. */
  latest<K extends Kind>(kind: K): Rec<K>[] {
    this.latestTable(kind)
    return this.all(kind)
  }

  put<K extends Kind>(kind: K, id: string, data: Records[K]) {
    return this.edit(kind, id, () => data)
  }

  update<K extends Kind>(kind: K, id: string, change: (current: Rec<K> | null) => Records[K] | null): boolean {
    return this.edit(kind, id, (row) => change(row && !row.deleted ? recordView(kind, row) : null))
  }

  remove<K extends Kind>(kind: K, id: string, allowed?: (current: Rec<K>) => boolean) {
    return this.edit(kind, id, (row) =>
      row && !row.deleted && (!allowed || allowed(recordView(kind, row))) ? 'delete' : null)
  }

  private get cursorKey() {
    return `sdbt:${this.userId}:cursor`
  }

  get cursor(): number {
    try {
      const value = Number(localStorage.getItem(this.cursorKey))
      return Number.isSafeInteger(value) && value > 0 ? value : 0
    } catch {
      return 0
    }
  }

  hasUnsent = () => KINDS.some((k) => Object.values(this.tables.get(k)?.rows ?? {}).some((r) => r.dirty))

  unsent(limit: number): ServerRow[] {
    const pending: ServerRow[] = []
    for (const kind of KINDS) {
      for (const r of Object.values(this.read(kind))) {
        if (r.dirty) pending.push({ kind, id: r.id, data: r.data, deleted: !!r.deleted, updated_at: r.updatedAt })
        if (pending.length === limit) return pending
      }
    }
    return pending
  }

  /** Apply the server's answer only if this is still the revision that was sent. */
  markSent(rows: ServerRow[], accepted = rows) {
    const sent = new Map(rows.map((row) => [JSON.stringify([row.kind, row.id]), row]))
    this.merge(accepted, (row, mine) => {
      const submitted = sent.get(JSON.stringify([row.kind, row.id]))
      if (!mine?.dirty || !submitted || mine.updatedAt !== submitted.updated_at ||
        !!mine.deleted !== submitted.deleted || JSON.stringify(mine.data) !== JSON.stringify(submitted.data)) return null
      return serverRow(row)
    }, true)
  }

  /** Only move the cursor once the whole page is safely stored. */
  receive(rows: (ServerRow & { seq: number })[]): number {
    const count = this.merge(rows, (row, mine) => {
      const next = serverRow(row)
      return mine && mine.updatedAt >= next.updatedAt ? null : next
    }, true)
    try {
      const previous = this.cursor
      const cursor = Math.max(previous, ...rows.map((r) => r.seq))
      if (cursor > previous) localStorage.setItem(this.cursorKey, String(cursor))
    } catch (error) {
      this.error = SAVE_ERROR
      this.changed()
      throw error
    }
    return count
  }

  private merge(rows: ServerRow[], next: (row: ServerRow, mine: Row | undefined) => Row | null, throwOnError = false): number {
    let count = 0
    let failed = false
    for (const kind of KINDS) {
      const group = rows.filter((row) => row.kind === kind)
      if (!group.length) continue
      try {
        const table: Table = Object.assign(Object.create(null), this.read(kind))
        let changed = 0
        let dataChanged = false
        for (const row of group) {
          const old = table[row.id]
          const current = next(row, old)
          if (!current) continue
          table[row.id] = current
          changed++
          dataChanged ||= !old || old.updatedAt !== current.updatedAt || old.deleted !== current.deleted ||
            JSON.stringify(old.data) !== JSON.stringify(current.data)
        }
        if (changed) this.save(kind, table, dataChanged)
        count += changed
      } catch {
        failed = true
      }
    }
    if (failed) this.error = SAVE_ERROR
    else if (count && this.error === SAVE_ERROR) this.error = null
    this.changed()
    if (failed && throwOnError) throw new Error(SAVE_ERROR)
    return count
  }

  private latestTable(kind: Kind): Table {
    try {
      return this.read(kind)
    } catch {
      this.error = READ_ERROR
      return this.tables.get(kind)?.rows ?? {}
    }
  }

  backup(): Backup {
    return {
      app: 'sdbt', version: 1, savedAt: new Date().toISOString(),
      records: Object.fromEntries(KINDS.map((k) => [k, Object.values(this.latestTable(k))])),
    }
  }

  /** Add a backup to what's here. The newer copy of each record wins. */
  restore(file: unknown): number {
    if (!object(file) || file.app !== 'sdbt' || file.version !== 1 || !object(file.records)) {
      throw new Error('That isn’t an SDBT backup file.')
    }
    const records = file.records
    const rows = KINDS.flatMap((kind) => {
      const entries = records[kind]
      return (Array.isArray(entries) ? entries : []).filter(validRow)
        .map((r) => ({ kind, id: r.id, data: r.data, deleted: !!r.deleted, updated_at: r.updatedAt }))
    })
    return this.merge(rows, (row, mine) => {
      const next = serverRow(row)
      return mine && mine.updatedAt >= next.updatedAt ? null : { ...next, dirty: true }
    })
  }
}

function withoutMetadata(data: object) {
  const { id: _id, updatedAt: _at, ...clean } = data as Record<string, unknown>
  return clean
}

const serverRow = (row: ServerRow): Row => ({
  id: row.id, updatedAt: new Date(row.updated_at).toISOString(), dirty: false, data: row.data,
  deleted: row.deleted ? true : undefined,
})

export type Backup = { app: 'sdbt'; version: 1; savedAt: string; records: Record<string, Row[]> }

const Context = createContext<BodyStore | null>(null)
const CloudSession = lazy(() => import('@/body/cloud').then(({ CloudSession }) => ({ default: CloudSession })))

function AccountStore({ userId, children }: { userId: string; children: ReactNode }) {
  const [store] = useState(() => new BodyStore(userId))
  return <Context value={store}>
    {(import.meta.env.VITE_BODY_API_URL || import.meta.env.VITE_BODY_AI_URL) &&
      <Suspense fallback={null}><CloudSession userId={userId} /></Suspense>}
    {children}
  </Context>
}

export function BodyStoreProvider({ userId, children }: { userId: string; children: ReactNode }) {
  return <AccountStore key={userId} userId={userId}>{children}</AccountStore>
}

export function useStore(): BodyStore {
  const store = useContext(Context)
  if (!store) throw new Error('useStore needs a BodyStoreProvider')
  return store
}

export function useRecords<K extends Kind>(kind: K): Rec<K>[] {
  const store = useStore()
  return useSyncExternalStore(store.subscribe, useCallback(() => store.all(kind), [store, kind]))
}

export function useProfile(): Rec<'profile'> | null {
  return useRecords('profile')[0] ?? null
}

export const useStoreError = () => {
  const store = useStore()
  return useSyncExternalStore(store.subscribe, () => store.error)
}

export const newId = () => crypto.randomUUID()

/** Check calendar boundaries while open, and immediately after waking a tab. */
export function subscribeToLocalTime(update: () => void) {
  let timer: number
  function refresh() {
    window.clearTimeout(timer)
    update()
    timer = window.setTimeout(refresh, 60_000 - Date.now() % 60_000)
  }
  refresh()
  window.addEventListener('focus', refresh)
  document.addEventListener('visibilitychange', refresh)
  return () => {
    window.clearTimeout(timer)
    window.removeEventListener('focus', refresh)
    document.removeEventListener('visibilitychange', refresh)
  }
}

const currentDay = () => dayKey()
export const useLocalDay = () => useSyncExternalStore(subscribeToLocalTime, currentDay)
