import type { Routine } from '@/body/types'

export const STARTER_ID = 'starter'

/** Steve's two-week starter plan. Every visit is the same, so there is nothing to decide. */
export const STARTER: Routine = {
  name: 'Starter workout',
  warmupMinutes: 5,
  items: [
    { exerciseId: 'leg-press', sets: 1, reps: 8 },
    { exerciseId: 'chest-press', sets: 1, reps: 8 },
    { exerciseId: 'cable-row', sets: 1, reps: 8 },
    { exerciseId: 'seated-leg-curl', sets: 1, reps: 10 },
  ],
  short: {
    warmupMinutes: 5,
    items: [
      { exerciseId: 'leg-press', sets: 1, reps: 8 },
      { exerciseId: 'chest-press', sets: 1, reps: 8 },
    ],
  },
  source: 'starter',
  active: true,
}
