import { useEffect, useMemo, useRef } from 'react'
import { WeekMarks } from '@/body/components/home/week-marks'
import { mainMuscles } from '@/body/lib/home'
import { visitsInWeek, weekStart } from '@/body/lib/week'
import { stage, useCue, useRoom, type Cue } from '@/body/stage'
import { MUSCLES, type Muscle, type Rec, type Workout } from '@/body/types'
import type { DayKey } from '@/lib/dates'
import { primary } from './styles'

/** The payoff: the body turns once, lit by what it just did. Reaching the weekly goal earns a second sweep. */
export function VisitDone({ visit, workouts, target, today, onClose }: {
  visit: Workout; workouts: Rec<'workout'>[]; target: number; today: DayKey; onClose: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const muscles = useMemo(() => [...new Set(visit.sets.flatMap((s) => mainMuscles(s.exerciseId)))], [visit])
  // The list can be a moment behind the save, so count this visit either way.
  const visits = Math.max(1, visitsInWeek(workouts.filter((w) => w.date <= today), weekStart(visit.date)).length)
  const goal = visits === target
  useRoom('home')
  useCue(useMemo<Cue>(() => ({
    highlight: Object.fromEntries(muscles.map((m) => [m, 1])) as Partial<Record<Muscle, number>>,
    label: `3D body. Trained: ${muscles.map((m) => MUSCLES[m]).join(', ') || 'warm-up only'}.`,
  }), [muscles]))
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
    const first = setTimeout(() => { stage.sweep(true); stage.pulse(muscles) }, 250)
    const second = goal ? setTimeout(() => { stage.sweep(); stage.pulse(muscles) }, 2000) : undefined
    return () => { clearTimeout(first); clearTimeout(second) }
  }, [muscles, goal])

  const minutes = visit.finishedAt ? Math.round((Date.parse(visit.finishedAt) - Date.parse(visit.startedAt)) / 60000) : 0
  const facts = [
    `${visit.sets.length} ${visit.sets.length === 1 ? 'set' : 'sets'}`,
    ...(muscles.length ? [`${muscles.length} ${muscles.length === 1 ? 'muscle' : 'muscles'}`] : []),
    ...(minutes >= 5 && minutes < 240 ? [`${minutes} min`] : []),
  ]
  return (
    <>
      <div data-gap className="h-[calc(56dvh-4.5rem)] split:h-[12dvh]" />
      <section role="status" className="px-1">
        <h1 ref={heading} tabIndex={-1} className="text-[52px] leading-none font-semibold tracking-[-0.045em] text-ink outline-none split:text-[64px]">That counts</h1>
        <p className="mt-3 text-[17px] text-ink-secondary">Your {visit.kind} visit is logged. {facts.join(', ')}.</p>
        <div className="mt-6"><WeekMarks visits={visits} target={target} fillLast /></div>
        <p className="mt-2.5 text-[17px] text-ink">
          <b className="tabular-nums">{visits} of {target}</b> visits this week{visits >= target ? '. Goal reached!' : ''}
        </p>
      </section>
      <button type="button" onClick={onClose} className={`${primary} mt-7`}>Close</button>
    </>
  )
}
