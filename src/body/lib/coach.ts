import { EXERCISE_BY_ID } from '@/body/data/exercises'
import type { LoggedSet, Profile, Rec, Review, Suggestion, WeightUnit } from '@/body/types'
import { convertWeight } from '@/body/lib/units'
import { addDays, dayKey, visitsInWeek, weekStart as mondayOf } from '@/body/lib/week'
import type { DayKey } from '@/lib/dates'

export const isAssisted = (exerciseId: string) => exerciseId === 'assisted-pull-up'

export function reviewReady(now: Date): { weekStart: DayKey } {
  const monday = mondayOf(dayKey(now))
  return { weekStart: now.getDay() === 0 && now.getHours() >= 17 ? monday : addDays(monday, -7) }
}

function setupDay(profile: Profile): DayKey | null {
  if (profile.completedAt.length === 10) return profile.completedAt
  const completed = new Date(profile.completedAt)
  return Number.isNaN(completed.getTime()) ? null : dayKey(completed)
}

export function needsReason(workouts: Rec<'workout'>[], profile: Profile | null, review: Review | null, now: Date) {
  const { weekStart } = reviewReady(now)
  if (!profile) return false
  const setup = setupDay(profile)
  if (!setup || setup >= weekStart) return false
  if (review?.weekStart === weekStart && review.reasonDone) return false
  return visitsInWeek(workouts, weekStart).length < profile.weeklyTarget
}

export function steadyWeeks(workouts: Rec<'workout'>[], profile: Profile | null, now: Date): number {
  if (!profile || profile.weeklyTarget < 1) return 0
  let { weekStart } = reviewReady(now)
  const setup = setupDay(profile)
  if (!setup) return 0
  const today = dayKey(now)
  const tally = new Map<DayKey, number>()
  for (const visit of workouts) {
    if (!visit.finishedAt || visit.date > today) continue
    const monday = mondayOf(visit.date)
    tally.set(monday, (tally.get(monday) ?? 0) + 1)
  }
  let count = 0
  while (weekStart > setup && (tally.get(weekStart) ?? 0) >= profile.weeklyTarget) {
    count++
    weekStart = addDays(weekStart, -7)
  }
  return count
}

export function welcomeBack(workouts: Rec<'workout'>[], now: Date): boolean {
  const today = dayKey(now)
  const [latest, previous] = workouts.filter((w) => w.finishedAt && w.date <= today).sort(newestVisit)
  return !!previous && previous.date <= addDays(latest.date, -7)
}

export const newestVisit = (a: Rec<'workout'>, b: Rec<'workout'>) =>
  b.date.localeCompare(a.date) || (b.finishedAt ?? b.startedAt).localeCompare(a.finishedAt ?? a.startedAt)

function stepInUnit(stepLb: number, unit: WeightUnit) {
  if (unit === 'lb' || !stepLb) return stepLb
  const kg = convertWeight(stepLb, 'lb', 'kg')
  return [1, 2, 2.5, 5].reduce((nearest, step) => Math.abs(step - kg) < Math.abs(nearest - kg) ? step : nearest)
}

type ExerciseVisit = { date: DayKey; planned: number | undefined; best: LoggedSet }

function bestSet(sets: LoggedSet[], exerciseId: string) {
  const direction = isAssisted(exerciseId) ? -1 : 1
  const load = (set: LoggedSet) => set.weight == null ? -Infinity : direction * convertWeight(set.weight, set.unit, 'lb')
  return sets.reduce((best, set) => {
    if (set.reps !== best.reps) return set.reps > best.reps ? set : best
    if (load(set) !== load(best)) return load(set) > load(best) ? set : best
    return (set.repsLeft ?? -1) > (best.repsLeft ?? -1) ? set : best
  })
}

function exerciseVisits(workouts: Rec<'workout'>[], sunday: DayKey) {
  const byExercise = new Map<string, ExerciseVisit[]>()
  for (const workout of workouts.filter((w) => w.finishedAt && w.date <= sunday).sort(newestVisit)) {
    const setsByExercise = new Map<string, LoggedSet[]>()
    for (const set of workout.sets) {
      const sets = setsByExercise.get(set.exerciseId) ?? []
      sets.push(set)
      setsByExercise.set(set.exerciseId, sets)
    }
    for (const [exerciseId, sets] of setsByExercise) {
      const visits = byExercise.get(exerciseId) ?? []
      if (visits.length === 2) continue
      visits.push({ date: workout.date, planned: workout.items.find((item) => item.exerciseId === exerciseId)?.reps,
        best: bestSet(sets, exerciseId) })
      byExercise.set(exerciseId, visits)
    }
  }
  return byExercise
}

function metWithRoom({ planned, best }: ExerciseVisit) {
  return planned != null && best.reps >= planned && (best.repsLeft ?? -1) >= 3
}

function missed({ planned, best }: ExerciseVisit) {
  return planned != null && best.reps < planned
}

function suggestionFor(exerciseId: string, visits: ExerciseVisit[], sunday: DayKey, unit: WeightUnit): Suggestion | null {
  const [last, previous] = visits
  const stepLb = EXERCISE_BY_ID[exerciseId]?.stepLb
  if (stepLb == null || last.best.weight == null) return null
  const from = convertWeight(last.best.weight, last.best.unit, unit)
  const base = { exerciseId, from, unit, decision: null, decidedAt: null }
  const assisted = isAssisted(exerciseId)
  const step = stepInUnit(stepLb, unit)
  const ease = (why: string): Suggestion => {
    const to = Number((assisted ? from + (from === 0 ? step : from * 0.1) : from * 0.9).toFixed(1))
    const light = !step || (!assisted && from <= step) || Math.abs(from - to) < 0.05
    return { ...base, action: light ? 'hold' : 'ease', to: light ? from : to, why }
  }

  // Offer a lighter re-entry in the first review after two weeks away.
  if (last.date <= addDays(sunday, -14)) {
    return last.date > addDays(sunday, -21) ? ease('It’s been at least two weeks since you did this exercise.') : null
  }
  if (!previous) return null
  if (previous.date <= addDays(last.date, -14)) {
    return last.date > addDays(sunday, -7) ? ease('Your last visit followed at least two weeks away from this exercise.') : null
  }
  if (missed(last) && missed(previous)) return ease('You were short of the planned reps on your last two visits.')
  if (!step || !metWithRoom(last) || !metWithRoom(previous) || previous.best.weight == null) return null

  const other = convertWeight(previous.best.weight, previous.best.unit, unit)
  if (Math.abs(from - other) > 0.001) return null
  // The catalog step is the smallest available adjustment for this exercise.
  const to = from + (assisted ? -step : step)
  if (to < 0) return null
  return { ...base, action: 'increase', to: Number(to.toFixed(2)), why: 'You hit the planned reps with at least three left on your last two visits.' }
}

export function suggest(workouts: Rec<'workout'>[], weekStart: DayKey, unit: WeightUnit): Suggestion[] {
  const sunday = addDays(weekStart, 6)
  const suggestions: Suggestion[] = []
  for (const [exerciseId, visits] of exerciseVisits(workouts, sunday)) {
    const next = suggestionFor(exerciseId, visits, sunday, unit)
    if (next) suggestions.push(next)
  }
  return suggestions
}

export function reviewSuggestions(workouts: Rec<'workout'>[], reviews: Rec<'review'>[], weekStart: DayKey, unit: WeightUnit) {
  const current = reviews.find((review) => review.weekStart === weekStart)
  const decisions = current?.suggestions.filter((item) => item.decision) ?? []
  const sunday = addDays(weekStart, 6)
  const next = suggest(workouts, weekStart, unit)
  const prior = reviews.filter((review) => review.weekStart < weekStart).sort((a, b) => b.weekStart.localeCompare(a.weekStart))
  const fresh = next.filter((suggestion) => {
    if (decisions.some((item) => item.exerciseId === suggestion.exerciseId)) return false
    const decided = prior.find((review) => review.suggestions.some((item) =>
      item.exerciseId === suggestion.exerciseId && item.action === suggestion.action && item.decision))
    if (!decided) return true
    const end = addDays(decided.weekStart, 6)
    return workouts.some((w) => w.finishedAt && w.date > end && w.date <= sunday &&
      w.sets.some((set) => set.exerciseId === suggestion.exerciseId))
  })
  return [...decisions, ...fresh].sort((a, b) => a.exerciseId.localeCompare(b.exerciseId))
}
