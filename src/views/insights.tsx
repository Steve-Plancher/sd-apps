import { useMemo, useState } from 'react'
import { dayAt, weeksOf } from '@/brain/rings'
import { useRings, type RingsCue } from '@/brain/stage'
import { HabitHeatmap, type DaySelection } from '@/components/dashboard/habit-heatmap'
import { TrendChart, type TrendPoint } from '@/components/dashboard/trend-chart'
import { PageTitle, SectionLabel } from '@/components/layout/stage-shell'
import { Roll } from '@/components/motion'
import { Segmented } from '@/components/ui/segmented'
import type { Brain } from '@/hooks/use-brain'
import { fromKey, lastNDays, longestStreak, today, toKey, WEEKDAY_NAMES, weekdayTotals } from '@/lib/dates'

type Range = 'week' | 'month' | 'year'

const RANGES: { value: Range; label: string; days: number; heatmapWeeks: number; noun: string }[] = [
  { value: 'week', label: 'Week', days: 7, heatmapWeeks: 13, noun: 'last 7 days' },
  { value: 'month', label: 'Month', days: 30, heatmapWeeks: 13, noun: 'last 30 days' },
  { value: 'year', label: 'Year', days: 364, heatmapWeeks: 52, noun: 'last 12 months' },
]

const short = (key: string) => fromKey(key).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const percent = (value: number) => `${Math.round(value)}%`

export function InsightsView({ brain }: { brain: Brain }) {
  const [range, setRange] = useState<Range>('month')
  const [selection, setSelection] = useState<DaySelection | null>(null)
  const r = RANGES.find((x) => x.value === range)!
  const day = today()
  const { countsByDay } = brain
  const habitsCount = brain.habits.length
  const weeks = r.heatmapWeeks

  useRings(useMemo<RingsCue>(() => ({
    ...weeksOf((d) => habitsCount ? (countsByDay.get(d) ?? 0) / habitsCount : 0, day, weeks),
    label: `Growth rings for the ${r.label.toLowerCase()} view. ${weeks} weeks of habit completion, one piece per day.`,
    onPick: (pick) => {
      if (pick.ring < weeks) setSelection({ day: dayAt(pick, day, weeks), fromRings: true })
    },
  }), [countsByDay, habitsCount, day, weeks, r.label]))

  const days = useMemo(() => lastNDays(r.days, fromKey(day)), [r.days, day])
  const { points, max, unit } = useMemo(() => {
    if (range !== 'year') {
      const pts: TrendPoint[] = days.map((d) => ({
        key: d,
        tick: range === 'week' ? fromKey(d).toLocaleDateString(undefined, { weekday: 'short' }) : short(d),
        tooltip: fromKey(d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }),
        value: countsByDay.get(d) ?? 0,
      }))
      return { points: pts, max: habitsCount, unit: 'habits done' }
    }
    // A year of daily points is noise on a phone; sum each week instead.
    const pts: TrendPoint[] = []
    for (let i = 0; i < days.length; i += 7) {
      const wk = days.slice(i, i + 7)
      pts.push({
        key: wk[0],
        tick: fromKey(wk[0]).toLocaleDateString(undefined, { month: 'short' }),
        tooltip: `Week of ${short(wk[0])}`,
        value: wk.reduce((s, d) => s + (countsByDay.get(d) ?? 0), 0),
      })
    }
    return { points: pts, max: habitsCount * 7, unit: 'check-ins' }
  }, [countsByDay, habitsCount, days, range])

  const stats = useMemo(() => {
    const checkIns = days.reduce((s, d) => s + (countsByDay.get(d) ?? 0), 0)
    const possible = habitsCount * days.length
    const rate = possible ? Math.round((checkIns / possible) * 100) : 0

    const byWeekday = weekdayTotals(days, countsByDay)
    const top = Math.max(...byWeekday)
    const bestDay = top > 0 ? WEEKDAY_NAMES[byWeekday.indexOf(top)] : '—'

    const since = days[0]
    const tasksDone = brain.tasks.filter((t) => t.completed_at && toKey(new Date(t.completed_at)) >= since).length

    let longest = { days: 0, name: '' }
    for (const h of brain.habits) {
      const n = longestStreak(brain.entriesByHabit.get(h.id) ?? new Set())
      if (n > longest.days) longest = { days: n, name: h.name }
    }
    return { rate, bestDay, tasksDone, longest }
  }, [countsByDay, brain.entriesByHabit, brain.habits, brain.tasks, habitsCount, days])

  return (
    <>
      <PageTitle title="Insights" window="tall" />

      <div data-gap className="max-w-[420px]">
        <section className="glass rounded-[26px] p-4">
          <div className="mb-4 flex items-center gap-4">
            <p className="text-[64px] leading-none font-light tracking-[-0.05em] text-ink">
              <Roll value={stats.rate} format={percent} />
            </p>
            <p className="text-[15px] leading-snug text-ink-secondary">This is your completion rate for the {r.noun}.</p>
          </div>
          <Segmented kind="tabs" label="Time range" value={range} options={RANGES} onChange={(next) => {
            if (next === range) return
            setRange(next)
            setSelection(null)
          }} />

          <h2 className="mt-3 text-[17px] leading-tight font-semibold tracking-tight text-ink">Habits completed</h2>
          <p className="mb-2 text-[13px] text-ink-muted">
            {range === 'year' ? 'Check-ins per week' : 'Per day'}, {r.noun}
          </p>
          <TrendChart data={points} max={max} unit={unit} />
        </section>

        <section className="mt-3 glass rounded-[26px] p-4">
          <h2 className="text-[17px] font-semibold tracking-tight text-ink">Consistency</h2>
          <p className="mb-3 text-[13px] text-ink-muted">
            Each day shaded by how many habits you did, {range === 'year' ? 'last 12 months' : 'last 3 months'}
          </p>
          <HabitHeatmap countsByDay={countsByDay} total={Math.max(habitsCount, 1)} day={day} weeks={weeks}
            selection={selection} onSelect={(day) => setSelection({ day })} />
        </section>

        <SectionLabel>Highlights</SectionLabel>
        <dl className="divide-y divide-border overflow-hidden glass rounded-[26px]">
          {[
            ['Completion rate', `${stats.rate}%`],
            ['Tasks completed', String(stats.tasksDone)],
            ['Best day', stats.bestDay],
            ['Longest streak', stats.longest.days ? `${stats.longest.days} days · ${stats.longest.name}` : '—'],
          ].map(([label, value]) => (
            <div key={label} className="flex min-h-[48px] items-center justify-between gap-4 px-4 py-2.5">
              <dt className="text-[16px] text-ink">{label}</dt>
              <dd className="min-w-0 truncate text-right text-[16px] text-ink-muted tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 px-4 text-[13px] text-ink-muted">
          Rate, tasks and best day cover the {r.noun}. Longest streak is all time.
        </p>
      </div>
    </>
  )
}
