import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { KINDS, type Kind, type Rec, type Records } from '@/body/types'

/**
 * Body's data, saved on this device the moment it changes, so a refresh, a
 * flip to Brain or a dead signal at the gym never loses a set. Each account
 * has its own keys. `dirty` marks what a server hasn't seen yet.
 */
type Row = { id: string; updatedAt: string; dirty: boolean; deleted?: true; data: unknown }
type Table = Record<string, Row>

const keyFor = (userId: string, kind: Kind) => `sdbt:${userId}:${kind}`

export class BodyStore {
  private tables = {} as Record<Kind, Table>
  private views = new Map<Kind, unknown[]>()
  private listeners = new Set<() => void>()
  private userId: string
  /** Set when the device refuses to save. Shown as a banner. */
  error: string | null = null

  constructor(userId: string) {
    this.userId = userId
    for (const kind of KINDS) this.tables[kind] = this.read(kind)
  }

  private read(kind: Kind): Table {
    const raw = localStorage.getItem(keyFor(this.userId, kind))
    if (!raw) return {}
    try {
      return JSON.parse(raw) as Table
    } catch {
      // Keep the unreadable copy instead of saving over it.
      localStorage.setItem(`${keyFor(this.userId, kind)}:damaged-${Date.now()}`, raw)
      this.error = 'Some saved data on this device could not be read. A copy was kept.'
      return {}
    }
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    const onStorage = (e: StorageEvent) => {
      const kind = KINDS.find((k) => e.key === keyFor(this.userId, k))
      if (!kind) return
      this.tables[kind] = this.read(kind)
      this.changed(kind)
    }
    window.addEventListener('storage', onStorage)
    return () => {
      this.listeners.delete(fn)
      window.removeEventListener('storage', onStorage)
    }
  }

  private changed(kind: Kind) {
    this.views.delete(kind)
    for (const fn of this.listeners) fn()
  }

  private write(kind: Kind, id: string, row: Row) {
    // Re-read first: another tab may have saved since.
    this.tables[kind] = { ...this.read(kind), [id]: row }
    try {
      localStorage.setItem(keyFor(this.userId, kind), JSON.stringify(this.tables[kind]))
      this.error = null
    } catch {
      this.error = 'This device is out of space, so the last change is not saved.'
    }
    this.changed(kind)
  }

  /** Live records of one kind. The array is stable until that kind changes. */
  all<K extends Kind>(kind: K): Rec<K>[] {
    if (!this.views.has(kind)) {
      const rows = Object.values(this.tables[kind]).filter((r) => !r.deleted)
      this.views.set(kind, rows.map((r) => ({ ...(r.data as Records[K]), id: r.id, updatedAt: r.updatedAt })))
    }
    return this.views.get(kind) as Rec<K>[]
  }

  put<K extends Kind>(kind: K, id: string, data: Records[K]) {
    const { id: _id, updatedAt: _at, ...clean } = data as Rec<K>
    this.write(kind, id, { id, updatedAt: new Date().toISOString(), dirty: true, data: clean })
  }

  remove(kind: Kind, id: string) {
    const row = this.tables[kind][id]
    if (row) this.write(kind, id, { ...row, updatedAt: new Date().toISOString(), dirty: true, deleted: true })
  }
}

const Context = createContext<BodyStore | null>(null)

export function BodyStoreProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [store] = useState(() => new BodyStore(userId))
  return <Context value={store}>{children}</Context>
}

export function useStore(): BodyStore {
  const store = useContext(Context)
  if (!store) throw new Error('useStore needs a BodyStoreProvider')
  return store
}

/** Live list of one kind of record. */
export function useRecords<K extends Kind>(kind: K): Rec<K>[] {
  const store = useStore()
  return useSyncExternalStore(store.subscribe, useCallback(() => store.all(kind), [store, kind]))
}

/** The one profile, or null until setup is finished. */
export function useProfile(): Rec<'profile'> | null {
  const all = useRecords('profile')
  return useMemo(() => all[0] ?? null, [all])
}

export const useStoreError = () => {
  const store = useStore()
  return useSyncExternalStore(store.subscribe, () => store.error)
}

export const newId = () => crypto.randomUUID()
