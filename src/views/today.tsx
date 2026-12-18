import { ChevronRight } from 'lucide-react'
import { useMemo } from 'react'
import { PageTitle, SectionLabel } from '@/components/layout/stage-shell'
import { TaskList } from '@/components/dashboard/task-list'
import { CheckCircle, StreakBadge } from '@/components/ui/check-circle'
import type { Brain } from '@/hooks/use-brain'
import { currentStreak, today } from '@/lib/dates'
import { href } from '@/lib/router'
import { dayRings } from '@/brain/rings'
import { rings, useRings, type RingsCue } from '@/brain/stage'
import { HabitMarks } from '@/brain/today/habit-marks'

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

export function TodayView({ brain }: { brain: Brain }) {
  const day = today()

  const rows = useMemo(
    () =>
      brain.habits.map((h) => {
        const ticked = brain.entriesByHabit.get(h.id) ?? new Set<string>()
        return { habit: h, done: ticked.has(day), streak: currentStreak(ticked) }
      }),
    [brain.habits, brain.entriesByHabit, day],
  )

  const done = rows.filter((r) => r.done).length
  const total = rows.length
  const best = rows.reduce<(typeof rows)[number] | null>((b, r) => (!b || r.streak > b.streak ? r : b), null)

  const cue = useMemo<RingsCue>(() => ({
    ...dayRings(brain.habits, brain.entriesByHabit, day),
    label: `Growth rings. Today is the outer ring. ${done} of ${total} habits done today.`,
    onPick: total ? ({ piece }) => {
      const habit = brain.habits[piece]
      if (habit) window.location.hash = href.habit(habit.id)
    } : undefined,
  }), [brain.habits, brain.entriesByHabit, day, done, total])
  useRings(cue)

  function toggleHabit(habitId: number, piece: number, isDone: boolean) {
    void brain.toggleEntry(habitId, day)
    if (isDone) return
    rings.pulse(cue.rings.length - 1, piece)
    if (done + 1 === total) rings.sweep()
  }

  const headline =
    total === 0
      ? 'No habits yet'
      : done === total
        ? 'Every habit done today'
        : `${WORDS[done] ?? done} ${done === 1 ? 'habit' : 'habits'} down`
  const subline =
    total === 0
      ? 'Add one on the Habits tab to start a streak.'
      : best && best.streak > 0
        ? `${best.streak}-day streak on ${best.habit.name}`
        : `${total - done} to go today`

  return (
    <>
      <PageTitle
        title="Today"
        window="tall"
        subtitle={new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
      />

      <section className="max-w-[420px] px-1">
        <p className="stage-text text-[30px] leading-tight font-semibold tracking-tight text-ink">{headline}</p>
        <p className="mt-1 text-[14px] text-ink-muted">{subline}</p>
        <HabitMarks done={done} total={total} />
      </section>

      <div className="max-w-[420px]">
        <SectionLabel>Tasks</SectionLabel>
        <section className="overflow-hidden glass rounded-[26px]">
          <TaskList tasks={brain.tasks} loading={brain.loading} onAdd={brain.addTask} onToggle={brain.toggleTask} onRemove={brain.removeTask} />
        </section>
      </div>

      <div className="max-w-[420px]">
        <SectionLabel
          action={
            <a href={href.habits} className="inline-flex min-h-11 items-center text-[14px] font-semibold text-accent">
              Manage
            </a>
          }
        >
          Habits
        </SectionLabel>
        <section className="overflow-hidden glass rounded-[26px]">
          {rows.length === 0 ? (
            <a href={href.habits} className="flex items-center justify-between px-4 py-4 text-[15px] text-accent">
              Add your first habit
              <ChevronRight size={18} aria-hidden="true" />
            </a>
          ) : (
            <ul className="divide-y divide-border">
              {rows.map(({ habit, done: isDone, streak }, piece) => (
                <li key={habit.id} className="flex min-h-[52px] items-center gap-3 px-4">
                  <a href={href.habit(habit.id)} className="min-w-0 flex-1 truncate py-3 text-[16px] text-ink">
                    {habit.name}
                  </a>
                  <StreakBadge days={streak} />
                  <CheckCircle
                    checked={isDone}
                    onToggle={() => toggleHabit(habit.id, piece, isDone)}
                    label={isDone ? `Untick ${habit.name} for today` : `Tick ${habit.name} for today`}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
