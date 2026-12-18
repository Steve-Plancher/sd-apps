import { liveQuery, type Subscription } from 'dexie'
import { createContext, lazy, Suspense, use, useCallback, useContext, useSyncExternalStore, type ReactNode } from 'react'
import { copyFromLocalStorage, scrubTombstone } from '@/body/copy-local'
import { STARTER } from '@/body/data/starter'
import { bodyDb, type BodyDb, type Row, type StoredRow } from '@/body/db'
import { backupRow, fitsRecordData, object, validRecordId } from '@/body/lib/valid-record'
import { dayKey } from '@/body/lib/week'
import type { ServerRow } from '@/body/sync'
import { KINDS, type Kind, type Rec, type Records } from '@/body/types'

const SAVE_ERROR = 'This device couldn’t save the last change. Try again.'
const READ_ERROR = 'Saved records on this device couldn’t be read.'
const DAMAGED = 'Some saved data on this device could not be read. A copy was kept.'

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

/**
 * Body records stay on this device, in a separate IndexedDB database per account.
 * Reads come from memory, kept current by Dexie's live queries, which also see other
 * tabs. A change shows only after the database has stored it, so nothing looks saved
 * when it isn't.
 */
export class BodyStore {
  private tables = new Map<Kind, Map<string, StoredRow>>()
  private views = new Map<Kind, unknown[]>()
  private versions = new Map<Kind, number>()
  private listeners = new Set<() => void>()
  private watching: Subscription[] = []
  private start?: ReturnType<typeof setTimeout>
  private savedCursor = 0
  readonly userId: string
  readonly db: BodyDb
  error: string | null = null

  private constructor(userId: string) {
    this.userId = userId
    this.db = bodyDb(userId)
  }

  /** Open the account's database, bring over older saved data, and load it into memory. */
  static async open(userId: string): Promise<BodyStore> {
    const store = new BodyStore(userId)
    try {
      await store.db.open()
      if (await copyFromLocalStorage(store.db, userId)) store.error = DAMAGED
      const [rows, cursor] = await Promise.all([
        store.db.transaction('rw', store.db.records, async () => {
          const changed: StoredRow[] = []
          const rows = (await store.db.records.toArray()).map((row) => {
            const scrubbed = scrubTombstone(row)
            if (scrubbed !== row) changed.push(scrubbed)
            return scrubbed
          })
          await store.db.records.bulkPut(changed)
          return rows
        }),
        store.db.meta.get('cursor'),
      ])
      for (const kind of KINDS) store.show(kind, rows.filter((row) => row.kind === kind))
      store.savedCursor = Number(cursor?.value) || 0
      // After the first screen has drawn. The first look at each list catches anything that changed meanwhile.
      store.start = setTimeout(() => store.watch(), 1000)
    } catch {
      store.error = READ_ERROR
    }
    return store
  }

  close() {
    clearTimeout(this.start)
    for (const subscription of this.watching) subscription.unsubscribe()
    this.db.close()
  }

  private rowsOf = (kind: Kind) => this.db.records.where({ kind }).toArray()

  private show(kind: Kind, rows: StoredRow[]) {
    this.tables.set(kind, new Map(rows.map((row) => [row.id, row])))
    this.views.delete(kind)
  }

  /** Follow changes made by other tabs. This tab's own changes are already in memory. */
  private watch() {
    this.watching = KINDS.map((kind) => liveQuery(async () => {
      const version = this.versions.get(kind)
      return { version, rows: await this.rowsOf(kind) }
    }).subscribe({
      next: ({ version, rows }) => {
        // Read before this tab's latest save finished: read again instead of going back in time.
        if (version !== this.versions.get(kind)) return void this.reload(kind)
        const now = this.tables.get(kind)
        if (now?.size === rows.length && rows.every((row) => same(now.get(row.id), row))) return
        this.show(kind, rows)
        this.changed()
      },
      error: () => { this.error = READ_ERROR; this.changed() },
    }))
  }

  private async reload(kind: Kind) {
    try {
      for (;;) {
        const version = this.versions.get(kind)
        const rows = await this.rowsOf(kind)
        if (version !== this.versions.get(kind)) continue
        this.show(kind, rows)
        this.changed()
        return
      }
    } catch { /* The live query reports read problems. */ }
  }

  /** Put stored rows into memory, right after their transaction finished. */
  private apply(rows: StoredRow[]) {
    for (const row of rows) {
      const table = this.tables.get(row.kind) ?? new Map<string, StoredRow>()
      table.set(row.id, row)
      this.tables.set(row.kind, table)
      this.views.delete(row.kind)
      this.versions.set(row.kind, (this.versions.get(row.kind) ?? 0) + 1)
    }
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => void this.listeners.delete(fn)
  }

  private changed() {
    for (const fn of this.listeners) fn()
  }

  private async edit<K extends Kind>(kind: K, id: string, change: (row?: StoredRow) => Records[K] | 'delete' | null): Promise<boolean> {
    try {
      const saved = await this.db.transaction('rw', this.db.records, async () => {
        const row = await this.db.records.get([kind, id])
        const data = change(row)
        if (data === null) return null
        const updatedAt = new Date(Math.max(Date.now(), row ? Date.parse(row.updatedAt) + 1 : 0)).toISOString()
        const next: StoredRow = data === 'delete'
          ? { kind, id, data: {}, updatedAt, dirty: true, deleted: true }
          : { kind, id, updatedAt, dirty: true, data: withoutMetadata(data) }
        await this.db.records.put(next)
        return next
      })
      if (!saved) return false
      this.apply([saved])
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
      const rows = [...this.tables.get(kind)?.values() ?? []]
      this.views.set(kind, rows.filter((r) => !r.deleted).map((row) => recordView(kind, row)))
    }
    return this.views.get(kind) as Rec<K>[]
  }

  /** Straight from the database, so edits from another tab are there even before its live query ran. */
  async latest<K extends Kind>(kind: K): Promise<Rec<K>[]> {
    await this.reload(kind)
    return this.all(kind)
  }

  /** All three answer true once the change is stored, and false if it wasn't. */
  put<K extends Kind>(kind: K, id: string, data: Records[K]) {
    return this.edit(kind, id, () => data)
  }

  update<K extends Kind>(kind: K, id: string, change: (current: Rec<K> | null) => Records[K] | null) {
    return this.edit(kind, id, (row) => change(row && !row.deleted ? recordView(kind, row) : null))
  }

  remove<K extends Kind>(kind: K, id: string, allowed?: (current: Rec<K>) => boolean) {
    return this.edit(kind, id, (row) =>
      row && !row.deleted && (!allowed || allowed(recordView(kind, row))) ? 'delete' : null)
  }

  async eraseAll(): Promise<boolean> {
    const prefix = `sdbt:${this.userId}:`
    const drafts = ['setup-draft', 'setup-draft-v1', 'setup-draft-v2', 'setup-draft-v3']
    const removed: { storage: Storage; key: string; value: string }[] = []
    try {
      const saved = await this.db.transaction('rw', this.db.records, this.db.photos, async () => {
        const rows = await this.db.records.toArray()
        const now = Date.now()
        const tombstones = rows.filter((row) => !row.deleted).map(({ kind, id, updatedAt }): StoredRow => ({
          kind, id, data: {}, updatedAt: new Date(Math.max(now, Date.parse(updatedAt) + 1)).toISOString(),
          dirty: true, deleted: true,
        }))
        await this.db.records.bulkPut(tombstones)
        await this.db.photos.clear()

        // An old copy can be imported again on the next open.
        const copies = [[localStorage, [...KINDS, ...drafts]], [globalThis.sessionStorage, drafts]] as const
        for (const [storage, suffixes] of copies) {
          if (!storage) continue
          for (const suffix of suffixes) {
            const key = prefix + suffix
            const value = storage.getItem(key)
            if (value === null) continue
            storage.removeItem(key)
            removed.push({ storage, key, value })
          }
        }
        return [...rows.filter((row) => row.deleted), ...tombstones]
      })
      this.apply(saved)
      this.error = null
      return true
    } catch {
      // Web Storage is outside Dexie's rollback.
      for (const { storage, key, value } of removed) {
        try {
          if (storage.getItem(key) === null) storage.setItem(key, value)
        } catch { /* Storage may no longer be available. */ }
      }
      this.error = SAVE_ERROR
      return false
    } finally {
      this.changed()
    }
  }

  get cursor(): number {
    return this.savedCursor
  }

  hasUnsent = () => KINDS.some((kind) => [...this.tables.get(kind)?.values() ?? []].some(sendable))

  async unsent(limit: number): Promise<ServerRow[]> {
    const rows = await this.db.records.filter(sendable).limit(limit).toArray()
    return rows.map((r) => ({ kind: r.kind, id: r.id, data: r.data, deleted: !!r.deleted, updated_at: r.updatedAt }))
  }

  /** Apply the server's answer only if this is still the revision that was sent. */
  async markSent(rows: ServerRow[], accepted = rows) {
    const sent = new Map(rows.map((row) => [JSON.stringify([row.kind, row.id]), row]))
    await this.merge(accepted, (row, mine) => {
      const submitted = sent.get(JSON.stringify([row.kind, row.id]))
      if (!mine?.dirty || !submitted || mine.updatedAt !== submitted.updated_at ||
        !!mine.deleted !== submitted.deleted || JSON.stringify(mine.data) !== JSON.stringify(submitted.data)) return null
      return scrubTombstone(serverRow(row))
    })
  }

  /** A page of rows and the new place in the sync are stored together, or not at all. */
  async receive(rows: (ServerRow & { seq: number })[]): Promise<number> {
    const cursor = Math.max(this.savedCursor, ...rows.map((r) => r.seq))
    const count = await this.merge(rows, (row, mine) => {
      const next = serverRow(row)
      return mine && mine.updatedAt >= next.updatedAt ? null : scrubTombstone(next)
    }, cursor)
    this.savedCursor = cursor
    return count
  }

  private async merge(rows: ServerRow[], next: (row: ServerRow, mine: StoredRow | undefined) => StoredRow | null, cursor?: number): Promise<number> {
    const known = rows.filter((row) => KINDS.includes(row.kind))
    try {
      const changed = await this.db.transaction('rw', this.db.records, this.db.meta, async () => {
        // A later duplicate in the same batch must see the earlier one.
        const mine = new Map<string, StoredRow>()
        for (const row of await this.db.records.bulkGet(known.map((row) => [row.kind, row.id] as [Kind, string]))) {
          if (row) mine.set(`${row.kind}/${row.id}`, row)
        }
        const result = new Map<string, StoredRow>()
        for (const row of known) {
          const key = `${row.kind}/${row.id}`
          const current = next(row, mine.get(key))
          if (!current) continue
          mine.set(key, current)
          result.set(key, current)
        }
        await this.db.records.bulkPut([...result.values()])
        if (cursor !== undefined) await this.db.meta.put({ key: 'cursor', value: cursor })
        return [...result.values()]
      })
      this.apply(changed)
      if (changed.length && this.error === SAVE_ERROR) this.error = null
      return changed.length
    } catch (error) {
      this.error = SAVE_ERROR
      throw error
    } finally {
      this.changed()
    }
  }

  async backup(): Promise<Backup> {
    const rows = await this.db.records.toArray()
    return {
      app: 'sdbt', version: 1, savedAt: new Date().toISOString(),
      records: Object.fromEntries(KINDS.map((kind) => [kind,
        rows.filter((row) => row.kind === kind).map(({ kind: _kind, ...row }) => row.deleted ? { ...row, data: {} } : row)])),
    }
  }

  /** Validate the whole file and count changes without saving them. */
  async previewRestore(file: unknown): Promise<RestorePreview> {
    if (!object(file) || file.app !== 'sdbt' || file.version !== 1 || !object(file.records)) {
      throw new Error('That isn’t an SDBT backup file.')
    }
    const now = Date.now()
    let skipped = 0
    const incoming = new Map<string, ServerRow>()
    for (const [name, entries] of Object.entries(file.records)) {
      const kind = KINDS.find((kind) => kind === name)
      if (!Array.isArray(entries)) { skipped++; continue }
      if (!kind) { skipped += entries.length; continue }
      for (const entry of entries) {
        const row = backupRow(kind, entry, now)
        if (!row) { skipped++; continue }
        const key = `${kind}/${row.id}`
        const prior = incoming.get(key)
        if (!prior || prior.updated_at < row.updatedAt) {
          incoming.set(key, { kind, id: row.id, data: row.data, deleted: !!row.deleted, updated_at: row.updatedAt })
        }
      }
    }
    const rows = [...incoming.values()]
    const existing = await this.db.records.bulkGet(rows.map(({ kind, id }) => [kind, id]))
    let added = 0
    const removals = new Set<ServerRow>()
    const changes = rows.filter((row, index) => {
      const mine = existing[index]
      if (mine && mine.updatedAt >= row.updated_at) return false
      if (!row.deleted) added++
      else if (mine && !mine.deleted) removals.add(row)
      return true
    })
    return { rows: changes, added, removed: removals.size, removals, skipped }
  }

  /** Recheck timestamps in the write transaction so edits made during preview win. */
  restorePreview(preview: RestorePreview): Promise<number> {
    return this.merge(preview.rows, (row, mine) => {
      if (mine && mine.updatedAt >= row.updated_at) return null
      if (row.deleted && mine && !mine.deleted && !preview.removals.has(row)) return null
      return { ...serverRow(row), dirty: true }
    })
  }
}

const sendable = (row: StoredRow) =>
  row.dirty && KINDS.includes(row.kind) && validRecordId(row.id) && fitsRecordData(row.data) && Number.isFinite(Date.parse(row.updatedAt))

const same = (a: StoredRow | undefined, b: StoredRow) =>
  a?.updatedAt === b.updatedAt && a.dirty === b.dirty && a.deleted === b.deleted

function withoutMetadata(data: object) {
  const { id: _id, updatedAt: _at, ...clean } = data as Record<string, unknown>
  return clean
}

const serverRow = (row: ServerRow): StoredRow => ({
  kind: row.kind, id: row.id, updatedAt: new Date(row.updated_at).toISOString(), dirty: false, data: row.data,
  ...(row.deleted && { deleted: true as const }),
})

export type RestorePreview = {
  rows: ServerRow[]
  removals: Set<ServerRow>
  added: number
  removed: number
  skipped: number
}

export type Backup = { app: 'sdbt'; version: 1; savedAt: string; records: Record<string, Row[]> }

const Context = createContext<BodyStore | null>(null)
const CloudSession = lazy(() => import('@/body/cloud').then(({ CloudSession }) => ({ default: CloudSession })))

/** One open store per account for as long as the app runs, as Dexie recommends. */
const stores = new Map<string, BodyStore>()
const opening = new Map<string, Promise<BodyStore>>()

export function openBodyStore(userId: string): Promise<BodyStore> {
  let open = opening.get(userId)
  if (!open) {
    open = BodyStore.open(userId).then((store) => {
      stores.set(userId, store)
      return store
    })
    opening.set(userId, open)
  }
  return open
}

/** Waits for the database only if it wasn't opened before the flip. */
export function BodyStoreProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const store = stores.get(userId) ?? use(openBodyStore(userId))
  return <Context key={userId} value={store}>
    {(import.meta.env.VITE_BODY_API_URL || import.meta.env.VITE_BODY_AI_URL) &&
      <Suspense fallback={null}><CloudSession userId={userId} /></Suspense>}
    {children}
  </Context>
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
