import type { Rec } from '@/body/types'
import type { DayKey } from '@/lib/dates'

const parse = (day: DayKey) => {
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(0)
  date.setHours(12, 0, 0, 0)
  date.setFullYear(y, m - 1, d)
  return date
}
const key = (d: Date): DayKey =>
  `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const dayKey = (date = new Date()): DayKey => key(date)

export function addDays(day: DayKey, n: number): DayKey {
  const d = parse(day)
  d.setDate(d.getDate() + n)
  return key(d)
}

/** Body weeks run Monday to Sunday, so Sunday's review closes the week. */
export function weekStart(day: DayKey): DayKey {
  return addDays(day, -((parse(day).getDay() + 6) % 7))
}

/** Finished workouts in the week starting on `monday`. Short ones count the same. */
export const visitsInWeek = (workouts: Rec<'workout'>[], monday: DayKey) =>
  workouts.filter((w) => w.finishedAt && weekStart(w.date) === monday)

/** Full years since a birthday. NaN when the date is missing or not real. */
export function ageOn(birthday: DayKey, today: DayKey): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday ?? '') || key(parse(birthday)) !== birthday) return NaN
  return Number(today.slice(0, 4)) - Number(birthday.slice(0, 4)) - (today.slice(5) < birthday.slice(5) ? 1 : 0)
}

/** The 1st of the month after `day`: when tape measurements are next due. */
export function nextMonthStart(day: DayKey): DayKey {
  const d = parse(day)
  return key(new Date(d.getFullYear(), d.getMonth() + 1, 1))
}
