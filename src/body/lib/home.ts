import { EXERCISE_BY_ID } from '@/body/data/exercises'
import { dayKey, visitsInWeek, weekStart } from '@/body/lib/week'
import type { Muscle, Rec, Routine, RoutineItem } from '@/body/types'
import { fromKey, type DayKey } from '@/lib/dates'

export const LAYERS = {
  workout: 'Today’s workout',
  recent: 'Trained recently',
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

/** The muscles an exercise is for. Empty for one this version doesn't know. */
export const mainMuscles = (exerciseId: string): readonly Muscle[] =>
  (Object.hasOwn(EXERCISE_BY_ID, exerciseId) ? EXERCISE_BY_ID[exerciseId]?.main : undefined) ?? []

const HOUR = 3_600_000
/** How long a muscle keeps glowing after it was trained. It says when, not whether it has recovered. */
export const GLOW_HOURS = 72

/** When each muscle was last a main mover, newest first wins. */
export function lastTrained(workouts: readonly Rec<'workout'>[], now: Date): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {}
  for (const { sets, date } of workouts) {
    for (const { exerciseId, at } of sets) {
      const time = Number.isNaN(Date.parse(at)) ? fromKey(date).getTime() : Date.parse(at)
      if (time > now.getTime()) continue
      for (const m of mainMuscles(exerciseId)) out[m] = Math.max(out[m] ?? 0, time)
    }
  }
  return out
}

export function recentGlow(trained: Partial<Record<Muscle, number>>, now: Date): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {}
  for (const [m, time] of Object.entries(trained) as [Muscle, number][]) {
    const left = 1 - (now.getTime() - time) / (GLOW_HOURS * HOUR)
    if (left > 0) out[m] = left
  }
  return out
}

export function agoLabel(time: number, now: Date): string {
  const days = Math.round((fromKey(dayKey(now)).getTime() - fromKey(dayKey(new Date(time))).getTime()) / (24 * HOUR))
  return days <= 0 ? 'Trained today' : days === 1 ? 'Trained yesterday' : `${days} days ago`
}

const AREAS: [string, Muscle[]][] = [
  ['legs', ['quads', 'hamstrings', 'glutes', 'adductors', 'calves']],
  ['chest', ['chest']],
  ['back', ['lats', 'upper_back', 'lower_back']],
  ['shoulders', ['shoulders']],
  ['arms', ['biceps', 'triceps', 'forearms']],
  ['core', ['abs']],
]

/** "Legs, chest and back" for a plan, or '' when nothing in it is known. */
export function areasOf(items: readonly RoutineItem[]): string {
  const lit = highlightFor(items)
  const names = AREAS.filter(([, muscles]) => muscles.some((m) => lit[m] === 1)).map(([name]) => name)
  if (!names.length) return ''
  if (names.length > 4) return 'Full body'
  const text = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
  return text[0].toUpperCase() + text.slice(1)
}

/** Minutes a full visit takes: the middle of the last five like it, or a guess from the plan. */
export function visitMinutes(routine: Pick<Routine, 'items' | 'warmupMinutes'> & { id?: string }, workouts: readonly Rec<'workout'>[]): number {
  const took = workouts
    .filter((w) => w.finishedAt && w.kind === 'full' && w.routineId === routine.id)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 5)
    .map((w) => (Date.parse(w.finishedAt!) - Date.parse(w.startedAt)) / 60000)
    .filter((minutes) => minutes >= 5 && minutes <= 180).sort((a, b) => a - b)
  const minutes = took.length >= 3 ? took[Math.floor(took.length / 2)]
    : routine.warmupMinutes + routine.items.reduce((n, item) => n + item.sets * 4, 0)
  return Math.max(5, Math.round(minutes / 5) * 5)
}

/** The one thing Home says first. */
export function todayLine({ open, routine, workouts, target, today }: {
  open: Rec<'workout'> | null; routine: Routine & { id: string }; workouts: readonly Rec<'workout'>[]; target: number; today: DayKey
}): { title: string; detail: string } {
  if (open) {
    const planned = [...new Set(open.items.map((item) => item.exerciseId))]
    const left = planned.filter((id) => !open.sets.some((s) => s.exerciseId === id)).length
    return { title: 'Pick up where you left off.', detail: left ? `${left} of ${planned.length} exercises to go.` : 'Only the summary is left.' }
  }
  if (workouts.some((w) => w.finishedAt && w.date === today)) return { title: 'Done for today.', detail: 'Rest is part of it.' }
  const visits = visitsInWeek([...workouts].filter((w) => w.date <= today), weekStart(today)).length
  if (target > 0 && visits >= target) return { title: 'You hit your week.', detail: 'Anything more is extra.' }
  const areas = areasOf(routine.items)
  const minutes = `About ${visitMinutes(routine, workouts)} minutes`
  return { title: areas ? `${areas}.` : `${routine.name}.`, detail: target - visits === 1 ? `${minutes} to finish your week.` : `${minutes}.` }
}
