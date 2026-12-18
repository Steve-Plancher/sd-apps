import { ChevronLeft, ChevronRight } from 'lucide-react'
import { animate, useMotionValue, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useRef, type PointerEvent } from 'react'
import { dayGridWidth, HabitDay } from '@/brain/habits/habit-day'
import { LAND } from '@/components/motion'
import { monthGrid, type DayKey } from '@/lib/dates'
import { cn } from '@/lib/utils'

type Props = {
  month: number
  direction: number
  today: DayKey
  ticked: Set<DayKey>
  canGoNext: boolean
  onShift: (by: -1 | 1) => void
  onToggle: (date: DayKey) => void
}

const monthButton = 'flex size-11 items-center justify-center rounded-full text-accent enabled:hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent disabled:text-ink-muted disabled:opacity-40'

export function MonthCalendar({ month, direction, today, ticked, canGoNext, onShift, onToggle }: Props) {
  const date = new Date(Math.floor(month / 12), month % 12, 1)
  const name = date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const grid = monthGrid(date.getFullYear(), date.getMonth())
  const still = useReducedMotion()
  const pull = useMotionValue(0)
  const grip = useRef<{ id: number; x: number; y: number; held: boolean } | null>(null)

  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return
    grip.current = { id: e.pointerId, x: e.clientX, y: e.clientY, held: false }
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const g = grip.current
    if (!g || g.id !== e.pointerId) return
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (!g.held) {
      if (Math.hypot(dx, dy) < 8) return
      if (Math.abs(dy) >= Math.abs(dx)) {
        grip.current = null
        return
      }
      g.held = true
      // Capture on the grid's wrapper so a swipe off a day can't click it.
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (!still) pull.set(Math.max(-80, Math.min(80, dx * 0.4)))
  }

  function end(e: PointerEvent<HTMLDivElement>) {
    const g = grip.current
    if (!g || g.id !== e.pointerId) return
    grip.current = null
    if (!g.held) return
    const dx = e.clientX - g.x
    if (e.type === 'pointerup' && (dx >= 48 || (dx <= -48 && canGoNext))) {
      pull.jump(0)
      onShift(dx > 0 ? -1 : 1)
    } else if (!still) {
      void animate(pull, 0, LAND)
    }
  }

  return (
    <section className="glass rounded-[26px] py-3 max-[21rem]:-mx-2">
      <div className={cn(dayGridWidth, 'mb-2 flex items-center justify-between')}>
        <button type="button" onClick={() => onShift(-1)} aria-label="Previous month" className={monthButton}>
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <h2 className="text-[16px] font-bold text-ink">{name}</h2>
        <button type="button" onClick={() => onShift(1)} aria-label="Next month" disabled={!canGoNext} className={monthButton}>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>
      <div aria-hidden="true" className={cn(dayGridWidth, 'grid grid-cols-7 pb-1.5 text-center text-[12px] font-semibold text-ink-muted')}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((letter, i) => <span key={i}>{letter}</span>)}
      </div>
      <div className="touch-pan-y overflow-x-clip select-none"
        onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <m.div style={{ x: still ? 0 : pull }}>
          <m.div key={month} initial={still || !direction ? false : { x: direction * 54 }} animate={{ x: 0 }} transition={LAND}
            className={cn(dayGridWidth, 'grid grid-cols-7 gap-y-1')}>
            {grid.flatMap((week, row) => week.map((d, col) => d ? (
              <HabitDay key={d} date={d} today={today} ticked={ticked}
                before={week[col - 1] ?? null} after={week[col + 1] ?? null} onToggle={() => onToggle(d)} />
            ) : <span key={row * 7 + col} />))}
          </m.div>
        </m.div>
      </div>
    </section>
  )
}
