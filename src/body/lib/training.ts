import { STARTER, STARTER_ID } from '@/body/data/starter'
import { convertWeight } from '@/body/lib/units'
import { dayKey, weekStart } from '@/body/lib/week'
import type { LoggedSet, Rec, Routine, WeightUnit, Workout } from '@/body/types'
import type { DayKey } from '@/lib/dates'

export function openWorkout(workouts: readonly Rec<'workout'>[]): Rec<'workout'> | null {
  return workouts.find((workout) => workout.finishedAt === null) ?? null
}

export function activeRoutine(routines: readonly Rec<'routine'>[]): Routine & { id: string } {
  return routines.find((routine) => routine.active) ?? { ...STARTER, id: STARTER_ID }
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
    for (const set of workout.sets) {
      if (set.exerciseId === exerciseId && (!last || Date.parse(set.at) >= Date.parse(last.set.at))) {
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
): { weight: number | null; reps: number | null; repsLeft: number | null; fromDate: DayKey | null; suggested: boolean } {
  const last = lastFinishedSet(exerciseId, workouts)
  let weight = last?.set.weight == null ? null : convertWeight(last.set.weight, last.set.unit, unit)
  let newest = last ? Date.parse(last.set.at) : -Infinity
  let suggested = false
  for (const review of reviews) {
    for (const suggestion of review.suggestions) {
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

export function offersSecondSet(workouts: readonly Rec<'workout'>[], now: Date): boolean {
  const finished = workouts.filter((workout) => workout.finishedAt && workout.date <= dayKey(now))
  const first = finished.reduce<DayKey | null>((date, visit) => date === null || visit.date < date ? visit.date : date, null)
  if (!first || weekStart(first) >= weekStart(dayKey(now))) return false
  const firstWeek = finished.filter((visit) => weekStart(visit.date) === weekStart(first))
  return firstWeek.some((visit) => visit.feel === 'good') && !firstWeek.some((visit) => visit.feel === 'rough')
}

export function visitCounts(workouts: readonly Rec<'workout'>[]): { full: number; short: number } {
  const counts = { full: 0, short: 0 }
  for (const workout of workouts) {
    if (workout.finishedAt) counts[workout.kind]++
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
