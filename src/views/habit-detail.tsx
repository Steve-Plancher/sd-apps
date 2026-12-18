import { ChevronLeft, Flame, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { MonthCalendar } from '@/brain/habits/month-calendar'
import { firstVisibleRing, weekPieceFor } from '@/brain/habits/ring-index'
import { dayAt, weeksOf } from '@/brain/rings'
import { rings, useRings, type RingsCue } from '@/brain/stage'
import { PageTitle, SectionLabel } from '@/components/layout/stage-shell'
import { Roll } from '@/components/motion'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import type { Brain } from '@/hooks/use-brain'
import type { Habit } from '@/lib/api'
import { currentStreak, fromKey, lastNDays, longestStreak, toKey, type DayKey } from '@/lib/dates'
import { href } from '@/lib/router'

const WEEKS = 26
const EMPTY_TICKS = new Set<DayKey>()
const monthIndex = (date: Date) => date.getFullYear() * 12 + date.getMonth()
const whole = (value: number) => String(Math.round(value))

export function HabitDetailView({ brain, habitId }: { brain: Brain; habitId: number }) {
  const habit = brain.habits.find((h) => h.id === habitId)

  return (
    <>
      <a href={href.habits} className="-ml-1 inline-flex h-11 items-center gap-0.5 rounded-xl px-1 text-[16px] font-semibold text-accent focus-visible:outline-2 focus-visible:outline-accent">
        <ChevronLeft size={22} aria-hidden="true" />
        Habits
      </a>
      {habit ? <HabitHistory key={habit.id} brain={brain} habit={habit} /> : (
        <p className="glass max-w-[410px] rounded-[26px] px-4 py-6 text-center text-[15px] text-ink-muted">
          {brain.loading ? 'Loading…' : 'This habit doesn’t exist any more.'}
        </p>
      )}
    </>
  )
}

function HabitHistory({ brain, habit }: { brain: Brain; habit: Habit }) {
  const now = new Date()
  const day = toKey(now)
  const currentMonth = monthIndex(now)
  const [{ month, direction }, setCalendar] = useState({ month: currentMonth, direction: 0 })
  const [confirmDelete, setConfirmDelete] = useState(false)
  const ticked = brain.entriesByHabit.get(habit.id) ?? EMPTY_TICKS
  const streak = currentStreak(ticked)
  const best = longestStreak(ticked)
  const thisWeek = lastNDays(7, now).filter((d) => ticked.has(d)).length
  const monthSoFar = lastNDays(now.getDate(), now)
  const monthPct = Math.round((monthSoFar.filter((d) => ticked.has(d)).length / monthSoFar.length) * 100)

  useRings(useMemo<RingsCue>(() => ({
    ...weeksOf((d) => ticked.has(d) ? 1 : 0, day, WEEKS),
    label: `Growth rings. ${habit.name} over the last ${WEEKS} weeks. Tap a piece to see its month.`,
    onPick: ({ ring, piece }) => {
      const index = ring + firstVisibleRing(WEEKS)
      if (index >= WEEKS) return
      const next = monthIndex(fromKey(dayAt({ ring: index, piece }, day, WEEKS)))
      setCalendar((current) => next === current.month ? current : { month: next, direction: Math.sign(next - current.month) })
    },
  }), [day, habit.name, setCalendar, ticked]))

  function shift(by: -1 | 1) {
    setCalendar((current) => by === 1 && current.month >= currentMonth
      ? current : { month: current.month + by, direction: by })
  }

  function toggle(date: DayKey) {
    void brain.toggleEntry(habit.id, date)
    if (ticked.has(date)) return
    const pick = weekPieceFor(date, day, WEEKS)
    if (pick) rings.pulse(pick.ring, pick.piece)
  }

  return (
    <>
      <div data-gap className="max-w-[410px] wrap-anywhere [&>[data-gap]]:pointer-events-none!">
        <PageTitle window="tall" title={habit.name} />
      </div>

      <div className="max-w-[410px]">
        <section className="glass flex items-center gap-4 rounded-[26px] px-4 py-5">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-surface-2">
            <Flame size={28} className={streak > 0 ? 'fill-current text-streak-icon' : 'text-ink-muted'} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-[72px] leading-[0.9] font-light tracking-[-0.05em] text-ink"><Roll value={streak} format={whole} /></span>
              <span className="text-[16px] text-ink-secondary">day streak</span>
            </p>
            <p className="mt-2 text-[14px] text-ink-muted">Best so far: {best} {best === 1 ? 'day' : 'days'}</p>
          </div>
        </section>

        <section className="glass mt-3 grid grid-cols-3 divide-x divide-border rounded-[26px] py-3.5 text-center">
          {[
            [`${thisWeek}/7`, 'This week'],
            [`${monthPct}%`, 'This month'],
            [String(ticked.size), 'All time'],
          ].map(([value, label]) => (
            <div key={label}>
              <p className="text-[24px] leading-tight font-semibold tracking-tight text-ink tabular-nums">{value}</p>
              <p className="mt-0.5 text-[13px] text-ink-muted">{label}</p>
            </div>
          ))}
        </section>

        <SectionLabel>History</SectionLabel>
        <MonthCalendar month={month} direction={direction} today={day} ticked={ticked} canGoNext={month < currentMonth}
          onShift={shift} onToggle={toggle} />

        <button type="button" onClick={() => setConfirmDelete(true)}
          className="mt-7 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface-1 text-[15px] font-semibold text-critical focus-visible:outline-2 focus-visible:outline-critical">
          <Trash2 size={16} aria-hidden="true" />
          Delete habit
        </button>
      </div>

      {confirmDelete && (
        <Sheet title="Delete habit" onClose={() => setConfirmDelete(false)}>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="shrink-0" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button type="button" variant="primary"
              className="h-auto min-h-12 min-w-0 flex-1 bg-critical px-3 py-2 wrap-anywhere hover:bg-critical/90"
              onClick={() => {
                void brain.removeHabit(habit)
                window.location.hash = href.habits
              }}>
              Delete “{habit.name}” and its history
            </Button>
          </div>
        </Sheet>
      )}
    </>
  )
}
