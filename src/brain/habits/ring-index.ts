import { differenceInCalendarDays } from 'date-fns'
import { dayAt } from '@/brain/rings'
import { fromKey, type DayKey } from '@/lib/dates'

/** The scene drops the oldest rings once its texture is full. */
export const firstVisibleRing = (count: number) => Math.max(0, count - 64)

export function weekPieceFor(date: DayKey, today: DayKey, weeks: number) {
  const first = dayAt({ ring: firstVisibleRing(weeks), piece: 0 }, today, weeks)
  if (date < first || date > today) return
  const index = differenceInCalendarDays(fromKey(date), fromKey(first))
  return { ring: Math.floor(index / 7), piece: index % 7 }
}
