import type { Rings } from '@/brain/rings-scene'
import { currentWeek, lastNDays, toKey, fromKey, type DayKey } from '@/lib/dates'
import { addDays } from 'date-fns'

/* What the rings mean on each screen. Plain data in, plain data out, so it can be tested. */

type Ticks = Map<number, Set<DayKey>>
type HabitLike = { id: number }

/** Before there is anything to show: a young tree, all potential. */
export const EMPTY: Rings = { rings: Array.from({ length: 5 }, () => [0]) }

/** Today is the bark: one piece per habit, with the days before it inside. It closes when all are done. */
export function dayRings(habits: readonly HabitLike[], ticks: Ticks, day: DayKey, days = 14): Rings {
  if (!habits.length) return EMPTY
  return { rings: lastNDays(days, fromKey(day)).map((d) => habits.map((h) => (ticks.get(h.id)?.has(d) ? 1 : 0))), aged: true }
}

/** This week: one ring per habit, one piece per day, Sunday first. */
export function weekRings(habits: readonly HabitLike[], ticks: Ticks, day: DayKey): Rings {
  if (!habits.length) return EMPTY
  const week = currentWeek(fromKey(day))
  return { rings: habits.map((h) => week.map((d) => (ticks.get(h.id)?.has(d) ? 1 : 0))), ahead: week.filter((d) => d > day).length }
}

/** Whole weeks ending with this one, oldest at the centre. `value` gives each day 0 to 1. */
export function weeksOf(value: (day: DayKey) => number, day: DayKey, weeks: number): Rings {
  const sunday = fromKey(currentWeek(fromKey(day))[0])
  const rings = Array.from({ length: weeks }, (_, i) =>
    Array.from({ length: 7 }, (_, j) => {
      const d = toKey(addDays(sunday, (i - weeks + 1) * 7 + j))
      return d > day ? 0 : Math.min(1, Math.max(0, value(d)))
    }))
  return { rings, ahead: 6 - fromKey(day).getDay(), aged: true }
}

/** The day a picked ring and piece stand for in weeksOf(). */
export function dayAt(pick: { ring: number; piece: number }, day: DayKey, weeks: number): DayKey {
  return toKey(addDays(fromKey(currentWeek(fromKey(day))[0]), (pick.ring - weeks + 1) * 7 + pick.piece))
}
