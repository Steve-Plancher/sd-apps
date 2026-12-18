import { TAPE_SITES, type Meal, type Reading, type Sleep, type Workout } from '@/body/types'

const RECENT_MS = 30 * 24 * 60 * 60 * 1000
const tapeSites = new Set<Reading['site']>(TAPE_SITES)

export function gettingStartedProgress({ workouts, meals, sleep, readings }: {
  workouts: readonly Pick<Workout, 'finishedAt'>[]
  meals: readonly Meal[]
  sleep: readonly Sleep[]
  readings: readonly Pick<Reading, 'site'>[]
}) {
  return {
    workout: workouts.some(({ finishedAt }) => Boolean(finishedAt)),
    meal: meals.length > 0,
    sleep: sleep.length > 0,
    tape: readings.some(({ site }) => tapeSites.has(site)),
  }
}

export function showGettingStarted(
  completedAt: string | undefined, hiddenAt: string | null, progress: ReturnType<typeof gettingStartedProgress>, now: number,
) {
  if (!completedAt || hiddenAt === completedAt) return false
  const age = now - Date.parse(completedAt)
  return age >= 0 && age < RECENT_MS && Object.values(progress).some((done) => !done)
}
