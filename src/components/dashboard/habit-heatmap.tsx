import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { fromKey, heatmapDays, prettyDay, today, type DayKey } from '@/lib/dates'
import { cn } from '@/lib/utils'

export type DaySelection = { day: DayKey; fromRings?: boolean }
type Props = {
  /** How many habits were ticked on each day. */
  countsByDay: Map<DayKey, number>
  /** Denominator for the intensity ramp - the number of active habits. */
  total: number
  day?: DayKey
  weeks?: number
  selection: DaySelection | null
  onSelect: (day: DayKey) => void
}

const RAMP = ['var(--seq-0)', 'var(--seq-1)', 'var(--seq-2)', 'var(--seq-3)', 'var(--seq-4)']
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Continuous magnitude -> one hue, light to dark. Never a rainbow. */
function rampStep(count: number, total: number) {
  if (count === 0) return RAMP[0]
  if (total <= 1) return RAMP[4]
  const ratio = count / total
  if (ratio <= 0.25) return RAMP[1]
  if (ratio <= 0.5) return RAMP[2]
  if (ratio < 1) return RAMP[3]
  return RAMP[4]
}

export function HabitHeatmap({ countsByDay, total, day = today(), weeks = 26, selection, onSelect }: Props) {
  const selected = selection?.day
  const days = useMemo(() => heatmapDays(weeks, fromKey(day)), [day, weeks])
  const [hover, setHover] = useState<{ day: DayKey; x: number; y: number } | null>(null)
  const map = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)

  // When the grid is wider than the card (a full year on a phone), open on the
  // most recent weeks rather than the oldest.
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [day, weeks])

  useLayoutEffect(() => {
    if (!selection?.fromRings) return
    const cell = scroller.current?.querySelector('[aria-pressed="true"]')
    cell?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    map.current?.closest('section')?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }, [selection])

  // days is emitted in whole Mon-Sun weeks, so a fixed 7-row grid lines up.
  const columns = useMemo(() => {
    const out: DayKey[][] = []
    for (let i = 0; i < days.length; i += 7) out.push(days.slice(i, i + 7))
    // Rings start on Sunday. Reveal a picked day just outside the map's Mon-Sun weeks.
    if (selected && selected < days[0]) out.unshift(heatmapDays(1, fromKey(selected)))
    if (selected && selected > days[days.length - 1]) out.push(heatmapDays(1, fromKey(selected)))
    return out
  }, [days, selected])

  // Label the first visible month and every month transition. Month names are
  // allowed to overflow their own cell, matching the existing label style.
  const monthLabels = useMemo(
    () =>
      columns.map((col, i) => {
        const first = new Date(`${col[0]}T00:00:00`)
        const prev = i > 0 ? new Date(`${columns[i - 1][0]}T00:00:00`) : null
        if (prev && prev.getMonth() === first.getMonth() && prev.getFullYear() === first.getFullYear()) return ''
        return first.toLocaleString(undefined, { month: 'short' })
      }),
    [columns],
  )

  const countLabel = (d: DayKey) => `${countsByDay.get(d) ?? 0} of ${total} habits`

  return (
    <div ref={map} className="relative min-w-0">
      <div ref={scroller} onScroll={() => setHover(null)} className="-mx-1 overflow-x-auto scroll-pl-8 px-1 pb-1">
        <div
          className="grid gap-[3px] [--cell-min:13px] pointer-coarse:[--cell-min:44px]"
          style={{
            gridTemplateColumns: `auto repeat(${columns.length}, minmax(var(--cell-min), 1fr))`,
            gridTemplateRows: '16px repeat(7, auto)',
            gridAutoFlow: 'column',
          }}
        >
          <span className="sticky left-0 z-10 bg-surface-2" aria-hidden="true" />
          {WEEKDAYS.map((d, i) => (
            <span key={i} className="sticky left-0 z-10 flex items-center bg-surface-2 pr-1 text-[10px] text-ink-muted" aria-hidden="true">
              {d}
            </span>
          ))}

          {columns.flatMap((col, ci) => [
            <span key={`month-${col[0]}`} className="overflow-visible text-[10px] leading-[16px] whitespace-nowrap text-ink-muted">
              {monthLabels[ci]}
            </span>,
            ...col.map((date) => {
              const count = countsByDay.get(date) ?? 0
              const active = date === selected
              return (
                <button
                  key={date}
                  type="button"
                  aria-label={`${prettyDay(date)}: ${count} of ${total}`}
                  aria-pressed={active}
                  onFocus={() => { setHover(null); onSelect(date) }}
                  onClick={() => onSelect(date)}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== 'mouse' || !map.current) return
                    const cell = e.currentTarget.getBoundingClientRect()
                    const box = map.current.getBoundingClientRect()
                    const x = Math.max(72, Math.min(box.width - 72, cell.left - box.left + cell.width / 2))
                    setHover({ day: date, x, y: cell.top - box.top })
                  }}
                  onPointerLeave={() => setHover(null)}
                  className="grid aspect-square w-full place-items-center rounded-[6px] focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-accent"
                >
                  <span className={cn('size-full rounded-[6px] ring-1 pointer-coarse:size-7', active ? 'ring-2 ring-accent' : 'ring-border')}
                    style={{ background: rampStep(count, total) }} />
                </button>
              )
            }),
          ])}
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-ink-muted">
        <span>Less</span>
        {RAMP.map((c) => (
          <span
            key={c}
            className="size-[11px] rounded-[4px] ring-1 ring-border"
            style={{ background: c }}
          />
        ))}
        <span>More</span>
      </div>

      <div role="status" className="mt-2 flex flex-wrap items-baseline gap-x-2 text-[13px] empty:mt-0">
        {selected && <>
          <span className="font-semibold text-ink">{prettyDay(selected)}</span>
          <span className="text-ink-muted">{countLabel(selected)}</span>
        </>}
      </div>

      {hover && hover.day !== selected && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-20 w-max max-w-full -translate-x-1/2 -translate-y-full rounded-lg border border-border bg-surface-1 px-2.5 py-1.5 text-[12px] shadow-lg"
          style={{ left: hover.x, top: hover.y - 8 }}
        >
          <div className="font-medium text-ink">{prettyDay(hover.day)}</div>
          <div className="text-ink-muted">
            {countLabel(hover.day)}
          </div>
        </div>
      )}
    </div>
  )
}
