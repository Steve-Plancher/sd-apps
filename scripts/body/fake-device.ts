// IndexedDB and localStorage for tests that run without a browser.
import { Dexie } from 'dexie'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'

export const memory = new Map<string, string>()
export const limits = { full: false }
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (limits.full) throw new Error('quota')
      memory.set(k, v)
    },
  },
})

/** Each device has storage of its own. `use` switches to it. */
export function device() {
  const indexedDB = new IDBFactory()
  return { use: () => { Object.assign(Dexie.dependencies, { indexedDB, IDBKeyRange }) } }
}
device().use()
