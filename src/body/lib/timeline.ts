import { isAssisted } from '@/body/lib/coach'
import { readingIn } from '@/body/lib/measure'
import { convertWeight } from '@/body/lib/units'
import { addDays } from '@/body/lib/week'
import { TAPE_SITES, type Rec, type TapeSite, type WeightUnit } from '@/body/types'
import { fromKey, type DayKey } from '@/lib/dates'

/* Looking back. Days are counted from the first record, so a slider can move over them. */

type Point = { day: number; value: number }
export type Timeline = {
  start: DayKey
  /** The last day, which is today. */
  days: number
  visits: number[]
  weight: Point[]
  tape: Partial<Record<TapeSite, Point[]>>
  /** The weight exercise done on the most visits, with the heaviest set of each visit. The heavier lift wins a tie. */
  lift: { exerciseId: string; points: Point[] } | null
}

const dayNumber = (from: DayKey, day: DayKey) => Math.round((fromKey(day).getTime() - fromKey(from).getTime()) / 86_400_000)

/** null until there are two days to move between. */
export function buildTimeline(workouts: readonly Rec<'workout'>[], readings: readonly Rec<'reading'>[], unit: WeightUnit, today: DayKey): Timeline | null {
  const finished = workouts.filter((w) => w.finishedAt && w.date <= today)
  const past = readings.filter((r) => r.date <= today)
  const start = [...finished, ...past].reduce<DayKey | null>((min, { date }) => min === null || date < min ? date : min, null)
  if (!start || start >= today) return null
  const at = (day: DayKey) => dayNumber(start, day)

  // The newest edit of a day's reading wins.
  const series = (site: 'weight' | TapeSite, to: WeightUnit | 'cm') => {
    const byDay = new Map<number, { value: number; updatedAt: string }>()
    for (const r of past) {
      if (r.site !== site) continue
      const value = readingIn(r, to)
      const seen = byDay.get(at(r.date))
      if (value !== null && (!seen || r.updatedAt >= seen.updatedAt)) byDay.set(at(r.date), { value, updatedAt: r.updatedAt })
    }
    return [...byDay].map(([day, { value }]) => ({ day, value })).sort((a, b) => a.day - b.day)
  }

  const lifts = new Map<string, Map<number, number>>()
  for (const { date, sets } of finished) {
    for (const set of sets) {
      if (!set.weight || isAssisted(set.exerciseId)) continue
      const days = lifts.get(set.exerciseId) ?? new Map<number, number>()
      days.set(at(date), Math.max(days.get(at(date)) ?? 0, convertWeight(set.weight, set.unit, unit)))
      lifts.set(set.exerciseId, days)
    }
  }
  const [lift] = [...lifts].sort(([a, x], [b, y]) => y.size - x.size || Math.max(...y.values()) - Math.max(...x.values()) || a.localeCompare(b))

  return {
    start, days: at(today),
    visits: finished.map((w) => at(w.date)).sort((a, b) => a - b),
    weight: series('weight', unit),
    tape: Object.fromEntries(TAPE_SITES.map((site) => [site, series(site, 'cm')] as const).filter(([, points]) => points.length)),
    lift: lift ? { exerciseId: lift[0], points: [...lift[1]].map(([day, value]) => ({ day, value })).sort((a, b) => a.day - b.day) } : null,
  }
}

const before = (points: readonly Point[], day: number) => points.findLastIndex((p) => p.day <= day)

/** The last value recorded by then. Real entries only, nothing filled in. */
export const known = (points: readonly Point[], day: number): number | null => points[before(points, day)]?.value ?? null

/** A smooth path between readings, only for drawing the body. Before the first reading it uses the first. */
export function between(points: readonly Point[], day: number): number {
  const i = before(points, day)
  const a = points[i], b = points[i + 1]
  if (!a) return points[0].value
  if (!b) return a.value
  return a.value + (b.value - a.value) * ((day - a.day) / (b.day - a.day))
}

export function timelineAt(timeline: Timeline, position: number) {
  const day = Math.min(timeline.days, Math.max(0, Math.round(position)))
  return {
    date: addDays(timeline.start, day),
    weight: known(timeline.weight, day),
    visits: timeline.visits.filter((v) => v <= day).length,
    lift: timeline.lift && known(timeline.lift.points, day),
    tapeCm: Object.fromEntries(Object.entries(timeline.tape).map(([site, points]) => [site, between(points, position)])) as Partial<Record<TapeSite, number>>,
  }
}
