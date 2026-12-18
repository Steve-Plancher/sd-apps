import { EXERCISE_BY_ID } from '@/body/data/exercises'
import { STARTER, STARTER_ID } from '@/body/data/starter'
import { convertWeight, tidy } from '@/body/lib/units'
import { dayKey, weekStart } from '@/body/lib/week'
import type { LoggedSet, Rec, Routine, RoutineItem, WeightUnit, Workout } from '@/body/types'
import type { DayKey } from '@/lib/dates'

export function openWorkout(workouts: readonly Rec<'workout'>[]): Rec<'workout'> | null {
  return workouts.find((workout) => workout.finishedAt === null) ?? null
}

export function activeRoutine(routines: readonly Rec<'routine'>[]): Routine & { id: string } {
  const active = routines.reduce<Rec<'routine'> | null>((current, routine) =>
    routine.active && (!current || routine.updatedAt > current.updatedAt) ? routine : current, null)
  return active ?? { ...STARTER, id: STARTER_ID }
}

export function startWorkout(routine: Routine & { id: string }, now: Date): Workout {
  return {
    routineId: routine.id,
    name: routine.name,
    startedAt: now.toISOString(),
    date: dayKey(now),
    finishedAt: null,
    kind: 'full',
    warmupMinutes: routine.warmupMinutes,
    warmupDone: false,
    items: routine.items.map((item) => ({ ...item })),
    sets: [],
    feel: null,
  }
}

export function toShort(workout: Workout, routine: Routine): Workout {
  if (workout.kind === 'short') return workout
  return { ...workout, ...routine.short, kind: 'short', items: routine.short.items.map((item) => ({ ...item })) }
}

export function toFull(workout: Workout, routine: Routine): Workout {
  if (workout.kind === 'full') return workout
  return {
    ...workout, kind: 'full', warmupMinutes: routine.warmupMinutes,
    items: routine.items.map((item) => ({ ...item })),
  }
}

export function lastFinishedSet(exerciseId: string, workouts: readonly Rec<'workout'>[]) {
  let last: { set: LoggedSet; date: DayKey } | null = null
  for (const workout of workouts) {
    if (!workout.finishedAt) continue
    for (const set of workout.sets ?? []) {
      if (set.exerciseId === exerciseId && (!last || workout.date > last.date ||
        (workout.date === last.date && Date.parse(set.at) >= Date.parse(last.set.at)))) {
        last = { set, date: workout.date }
      }
    }
  }
  return last
}

export function prefill(
  exerciseId: string,
  workouts: readonly Rec<'workout'>[],
  reviews: readonly Rec<'review'>[],
  unit: WeightUnit,
  last = lastFinishedSet(exerciseId, workouts),
): { weight: number | null; reps: number | null; repsLeft: number | null; fromDate: DayKey | null; suggested: boolean } {
  let weight = last?.set.weight == null ? null : convertWeight(last.set.weight, last.set.unit, unit)
  let newest = last ? Date.parse(last.set.at) : -Infinity
  let suggested = false
  for (const review of reviews) {
    for (const suggestion of review.suggestions ?? []) {
      if (suggestion.exerciseId !== exerciseId || suggestion.decision !== 'accepted' || !suggestion.decidedAt) continue
      const decided = Date.parse(suggestion.decidedAt)
      if (!(decided > newest)) continue
      newest = decided
      weight = convertWeight(suggestion.to, suggestion.unit, unit)
      suggested = true
    }
  }
  return {
    weight, reps: last?.set.reps ?? null, repsLeft: last?.set.repsLeft ?? null,
    fromDate: last?.date ?? null, suggested,
  }
}

export function offersSecondSet(workouts: readonly Rec<'workout'>[], now: Date | DayKey): boolean {
  const today = typeof now === 'string' ? now : dayKey(now)
  const finished = workouts.filter((workout) => workout.finishedAt && workout.date <= today)
  const first = finished.reduce<DayKey | null>((date, visit) => date === null || visit.date < date ? visit.date : date, null)
  if (!first) return false
  const firstMonday = weekStart(first)
  if (firstMonday >= weekStart(today)) return false
  const firstWeek = finished.filter((visit) => weekStart(visit.date) === firstMonday)
  return firstWeek.some((visit) => visit.feel === 'good') && !firstWeek.some((visit) => visit.feel === 'rough')
}

export function visitCounts(workouts: readonly Rec<'workout'>[]): { full: number; short: number } {
  const counts = { full: 0, short: 0 }
  for (const workout of workouts) {
    if (workout.finishedAt) counts[workout.kind === 'short' ? 'short' : 'full']++
  }
  return counts
}

export function visitSteps(workout: Workout): string[] {
  return [
    ...(workout.warmupMinutes > 0 || workout.warmupDone ? ['warmup'] : []),
    ...new Set(workout.items.map((item) => item.exerciseId)),
    'finish',
  ]
}

export function stepDone(workout: Workout, step: string): boolean {
  if (step === 'warmup') return workout.warmupDone
  if (step === 'finish') return Boolean(workout.finishedAt)
  const planned = workout.items.filter((item) => item.exerciseId === step).reduce((n, item) => n + item.sets, 0)
  return planned > 0 && workout.sets.filter((set) => set.exerciseId === step).length >= planned
}

export function nextStep(workout: Workout, skipped: readonly string[], after?: string): string {
  const steps = visitSteps(workout)
  const remaining = steps.slice(after ? steps.indexOf(after) + 1 : 0)
  return remaining.find((step) => !skipped.includes(step) && !stepDone(workout, step)) ?? 'finish'
}

export function parseTrainingNumber(input: string): number | null {
  const text = input.trim().replace(',', '.')
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

export function weightStep(stepLb: number, unit: WeightUnit): number {
  if (unit === 'lb' || !stepLb) return stepLb
  const converted = convertWeight(stepLb, 'lb', 'kg')
  return [1, 2, 2.5, 5].reduce((best, step) =>
    Math.abs(step - converted) < Math.abs(best - converted) ? step : best,
  )
}

export const exerciseName = (id: string) => EXERCISE_BY_ID[id]?.name ?? id.replaceAll('-', ' ')

export const planLabel = ({ sets, reps }: RoutineItem) => `${sets} ${sets === 1 ? 'set' : 'sets'} of ${reps}`

export function setLabel(set: LoggedSet) {
  const weight = set.weight == null ? `${set.reps} ${set.reps === 1 ? 'rep' : 'reps'}` : `${tidy(set.weight)} ${set.unit} × ${set.reps}`
  return set.repsLeft == null ? weight : `${weight}, ${set.repsLeft === 5 ? '5+' : set.repsLeft} left`
}

export function stepName(step: string) {
  if (step === 'warmup') return 'Warm-up'
  if (step === 'finish') return 'Visit summary'
  return exerciseName(step)
}

/** Heavier than every finished set of this exercise before it. The first time isn't a record of anything. */
export function isNewBest(set: Pick<LoggedSet, 'exerciseId' | 'weight' | 'unit' | 'reps'>, workouts: readonly Rec<'workout'>[]): boolean {
  // Assisted pull-ups record the help given, so more weight isn't better.
  if (!set.weight || !set.reps || set.exerciseId === 'assisted-pull-up') return false
  const before = workouts.filter((w) => w.finishedAt).flatMap((w) => w.sets)
    .filter((s) => s.exerciseId === set.exerciseId && s.weight !== null && s.reps > 0)
    .map((s) => convertWeight(s.weight!, s.unit, set.unit))
  return before.length > 0 && set.weight > Math.max(...before) + 0.05
}

export type SetValues = Pick<LoggedSet, 'weight' | 'unit' | 'reps' | 'repsLeft'>

export function initialSet(item: RoutineItem, previous: LoggedSet | undefined, defaults: ReturnType<typeof prefill>, unit: WeightUnit): SetValues {
  let weight = defaults.weight
  if (previous) {
    weight = previous.weight
    if (weight !== null && previous.unit !== unit) weight = Number(tidy(convertWeight(weight, previous.unit, unit)))
  }
  return { unit, weight, reps: previous?.reps ?? defaults.reps ?? item.reps, repsLeft: null }
}
