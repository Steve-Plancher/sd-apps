import { EXERCISE_BY_ID } from '@/body/data/exercises'
import type { Muscle, RoutineItem } from '@/body/types'

export const LAYERS = {
  workout: 'Today’s workout',
  changes: 'Measurement changes',
  fat: 'Estimated body fat',
  lean: 'Estimated lean mass',
} as const
export type Layer = keyof typeof LAYERS

const HELPER = 0.4

/** Main movers glow fully, helpers dimmer. A muscle that is both stays bright. */
export function highlightFor(items: readonly RoutineItem[]): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {}
  for (const { exerciseId } of items) {
    const e = Object.hasOwn(EXERCISE_BY_ID, exerciseId) ? EXERCISE_BY_ID[exerciseId] : undefined
    if (!e) continue
    for (const m of e.helpers) out[m] = Math.max(out[m] ?? 0, HELPER)
    for (const m of e.main) out[m] = 1
  }
  return out
}

/** 8% fat or less draws no layer; 45% and up draws all of it. */
export const fatStrength = (percent: number) => Math.min(1, Math.max(0, (percent - 8) / 37))
