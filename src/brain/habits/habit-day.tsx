import { fromKey, prettyDay, type DayKey } from '@/lib/dates'
import { cn } from '@/lib/utils'

// Leave room for seven 44px targets before adding the panel's side gutters.
export const dayGridWidth = 'mx-auto w-[calc(100%-1.5rem)] min-w-[min(100%,308px)]'

type Props = {
  date: DayKey
  today: DayKey
  ticked: Set<DayKey>
  before: DayKey | null
  after: DayKey | null
  habitName?: string
  onToggle: () => void
}

export function HabitDay({ date, today, ticked, before, after, habitName, onToggle }: Props) {
  const on = ticked.has(date)
  const joinLeft = before !== null && ticked.has(before)
  const joinRight = after !== null && ticked.has(after)
  const future = date > today
  const weekday = habitName !== undefined
  const day = fromKey(date)

  return (
    <div className="relative flex justify-center">
      {on && (joinLeft || joinRight) && (
        <span aria-hidden="true" className={cn('pointer-events-none absolute inset-y-0 bg-accent',
          joinLeft ? 'left-0' : 'left-1/2', joinRight ? 'right-0' : 'right-1/2')} />
      )}
      <button
        type="button"
        disabled={future}
        onClick={onToggle}
        aria-pressed={on}
        aria-label={`${weekday ? `${habitName}, ` : ''}${prettyDay(date)}${on ? ', done' : ''}`}
        className={cn(
          'relative flex h-11 min-w-11 items-center justify-center rounded-full tabular-nums focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-4',
          weekday ? 'w-full flex-col text-[13px] leading-tight font-semibold' : 'w-11 text-[15px]',
          on ? 'bg-accent font-bold text-accent-ink focus-visible:outline-accent-ink'
            : cn('text-ink focus-visible:outline-accent', weekday ? 'enabled:hover:bg-surface-1' : 'enabled:hover:bg-surface-2'),
          date === today && (on ? 'ring-2 ring-accent-ink ring-inset' : 'font-bold ring-2 ring-accent ring-inset'),
          future && 'opacity-40',
        )}
      >
        {weekday && <span className="text-[11px]">{day.toLocaleDateString(undefined, { weekday: 'narrow' })}</span>}
        <span>{day.getDate()}</span>
      </button>
    </div>
  )
}
