import type { Routine } from '@/body/types'

// Only the device's workout navigation lives here. The visit and every set live in BodyStore.
export type VisitProgress = { step: string; skipped: string[]; routine: Routine }

const key = (id: string) => `sdbt:training-step:${id}`

export function readVisitProgress(id: string): VisitProgress | null {
  try {
    const raw = localStorage.getItem(key(id))
    if (!raw) return null
    const progress: VisitProgress = JSON.parse(raw)
    return typeof progress.step === 'string' && Array.isArray(progress.skipped) &&
      Array.isArray(progress.routine?.items) && Array.isArray(progress.routine?.short?.items) ? progress : null
  } catch {
    return null
  }
}

export function saveVisitProgress(id: string, progress: VisitProgress): boolean {
  try {
    localStorage.setItem(key(id), JSON.stringify(progress))
    return true
  } catch {
    return false
  }
}

export function clearVisitProgress(id: string) {
  try {
    localStorage.removeItem(key(id))
  } catch {
    // The visit is already closed in BodyStore.
  }
}
