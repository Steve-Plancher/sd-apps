import { ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { dayGridWidth, HabitDay } from '@/brain/habits/habit-day'
import { firstVisibleRing } from '@/brain/habits/ring-index'
import { weekRings } from '@/brain/rings'
import { rings, useRings, type RingsCue } from '@/brain/stage'
import { PageTitle, SectionLabel } from '@/components/layout/stage-shell'
import { Button } from '@/components/ui/button'
import { StreakBadge } from '@/components/ui/check-circle'
import type { Brain } from '@/hooks/use-brain'
import { currentStreak, currentWeek, fromKey, longestStreak, today, type DayKey } from '@/lib/dates'
import { href } from '@/lib/router'
import { cn } from '@/lib/utils'

export function HabitsView({ brain }: { brain: Brain }) {
  const { addHabit, entriesByHabit, habits, toggleEntry } = brain
  const [draft, setDraft] = useState('')
  const day = today()
  const week = useMemo(() => currentWeek(fromKey(day)), [day])
  const firstRing = firstVisibleRing(habits.length)
  useRings(useMemo<RingsCue>(() => {
    const visible = habits.slice(firstRing)
    const cue = weekRings(visible, entriesByHabit, day)
    const count = cue.rings.flat().filter((value) => value === 1).length
    return {
      ...cue,
      label: `Growth rings. ${count} habit ${count === 1 ? 'day' : 'days'} ticked this week.`,
      onPick: ({ ring }) => {
        const habit = visible[ring]
        if (habit) window.location.hash = href.habit(habit.id)
      },
    }
  }, [habits, entriesByHabit, firstRing, day]))

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.trim()) return
    void addHabit(draft.trim())
    setDraft('')
  }

  function toggle(habitId: number, date: DayKey, ticked: Set<DayKey>, index: number, piece: number) {
    void toggleEntry(habitId, date)
    if (ticked.has(date)) return
    if (index >= firstRing) rings.pulse(index - firstRing, piece)
    const best = longestStreak(new Set(ticked).add(date))
    if (best >= 7 && best > longestStreak(ticked)) rings.sweep()
  }

  return (
    <>
      <PageTitle window="window" title="Habits" subtitle="Tap a day to tick it. Tap a habit for its history." />

      <form onSubmit={submit} className="flex max-w-[410px] gap-2">
        <label htmlFor="new-habit" className="sr-only">
          New habit
        </label>
        <input
          id="new-habit"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Track a new habit…"
          className="h-11 min-w-0 flex-1 rounded-2xl border border-border bg-surface-1 px-3.5 text-[16px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
        />
        <Button type="submit" variant="primary" className="h-11 px-4 text-[15px]" disabled={!draft.trim()}>
          <Plus size={17} aria-hidden="true" />
          Add
        </Button>
      </form>

      <SectionLabel>This week</SectionLabel>
      {habits.length === 0 ? (
        <p className="glass max-w-[410px] rounded-[26px] px-4 py-6 text-center text-[15px] text-ink-muted">
          No habits yet. Add one above and your streak starts today.
        </p>
      ) : (
        <ul className="glass max-w-[410px] divide-y divide-border rounded-[26px] max-[21rem]:-mx-2">
          {habits.map((habit, index) => {
            const ticked = entriesByHabit.get(habit.id) ?? new Set<DayKey>()
            return (
              <li key={habit.id} className="pt-1.5 pb-3">
                <a href={href.habit(habit.id)} className="mx-3 flex min-h-11 items-center gap-2 rounded-xl px-1 focus-visible:outline-2 focus-visible:outline-accent">
                  <span className="min-w-0 flex-1 truncate text-[16px] font-semibold text-ink">{habit.name}</span>
                  <StreakBadge days={currentStreak(ticked)} />
                  <ChevronRight size={18} className="text-ink-muted" aria-hidden="true" />
                </a>
                <div className={cn(dayGridWidth, 'mt-1 grid grid-cols-7 rounded-full bg-surface-2')}>
                  {week.map((date, piece) => (
                    <HabitDay key={date} date={date} today={day} ticked={ticked} habitName={habit.name}
                      before={week[piece - 1] ?? null} after={week[piece + 1] ?? null}
                      onToggle={() => toggle(habit.id, date, ticked, index, piece)} />
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
