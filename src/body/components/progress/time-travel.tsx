import { Pause, Play, Undo2 } from 'lucide-react'
import { animate, useReducedMotion, type AnimationPlaybackControls } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ringData from '@/body/data/rings.json'
import { dateLabel } from '@/body/lib/measure'
import { shapeOffsets } from '@/body/lib/shape'
import { buildTimeline, timelineAt, type Timeline } from '@/body/lib/timeline'
import { exerciseName } from '@/body/lib/training'
import { tidy } from '@/body/lib/units'
import { addDays } from '@/body/lib/week'
import { Roll } from '@/body/motion'
import { useCue, type Cue } from '@/body/stage'
import type { Profile, Rec, WeightUnit } from '@/body/types'
import { fromKey, type DayKey } from '@/lib/dates'
import { focus, panel } from './ui'

const monthName = new Intl.DateTimeFormat(undefined, { month: 'short' })
const whole = (value: number) => String(Math.round(value))

/** Drag along your history, and the 3D body takes the shape it had on that day. */
export function TimeTravel({ workouts, readings, profile, today }: {
  workouts: Rec<'workout'>[]; readings: Rec<'reading'>[]; profile: Profile | null; today: DayKey
}) {
  const unit = profile?.weightUnit ?? 'lb'
  const timeline = useMemo(() => buildTimeline(workouts, readings, unit, today), [workouts, readings, unit, today])
  return timeline && timeline.days >= 14 ? <Traveller key={timeline.start} timeline={timeline} profile={profile} unit={unit} /> : null
}

function Traveller({ timeline, profile, unit }: { timeline: Timeline; profile: Profile | null; unit: WeightUnit }) {
  const { days } = timeline
  const [position, setPosition] = useState(days)
  const [playing, setPlaying] = useState(false)
  const run = useRef<AnimationPlaybackControls | null>(null)
  const still = useReducedMotion()
  useEffect(() => () => run.current?.stop(), [])
  const at = useMemo(() => timelineAt(timeline, position), [timeline, position])
  const model = profile?.bodyModel === 'female' ? 'female' : 'male'
  const now = position >= days
  useCue(useMemo<Cue>(() => ({
    offsets: now ? undefined : shapeOffsets(at.tapeCm, profile?.heightCm, ringData[model]),
    label: `3D body as of ${dateLabel(at.date)}.`,
  }), [at, now, profile?.heightCm, model]))

  const stop = useCallback(() => { run.current?.stop(); run.current = null; setPlaying(false) }, [])
  const play = () => {
    if (playing) return stop()
    const from = now ? 0 : position
    if (still) return setPosition(days)
    setPlaying(true)
    run.current = animate(from, days, { duration: 6 * Math.max(0.2, 1 - from / days), ease: 'linear', onUpdate: setPosition, onComplete: () => setPlaying(false) })
  }

  const months = useMemo(() => {
    const out: { at: number; name: string }[] = []
    for (let day = 0; day <= days; day++) {
      const date = addDays(timeline.start, day)
      if (date.endsWith('-01')) out.push({ at: day / days, name: monthName.format(fromKey(date)) })
    }
    const every = Math.ceil(out.length / 6)
    return out.filter((m, i) => i % every === 0 && m.at > 0.04 && m.at < 0.96)
  }, [timeline.start, days])

  return (
    <section aria-label="Look back" className={`${panel} mb-3 p-5`}>
      <div className="flex items-center gap-3">
        <h2 className="flex-1 text-[24px] leading-tight font-semibold tracking-[-0.03em] text-ink" aria-live={playing ? 'off' : 'polite'}>{now ? 'Today' : dateLabel(at.date)}</h2>
        {!now && !playing && (
          <button type="button" onClick={() => setPosition(days)} className={`${focus} inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold text-accent`}>
            <Undo2 size={17} aria-hidden="true" /> Today
          </button>
        )}
        <button type="button" onClick={play} aria-label={playing ? 'Pause' : 'Play your history'}
          className={`${focus} grid size-11 place-items-center rounded-full bg-accent text-accent-ink`}>
          {playing ? <Pause size={18} fill="currentColor" aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" />}
        </button>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2">
        <Figure label={`Weight, ${unit}`} value={at.weight} format={tidy} />
        <Figure label="Visits so far" value={at.visits} format={whole} />
        {timeline.lift && <Figure label={`${exerciseName(timeline.lift.exerciseId)}, ${unit}`} value={at.lift} format={tidy} />}
      </dl>
      <div className="relative mt-5 h-14">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-8 overflow-hidden rounded-full bg-surface-2">
          <div className="absolute inset-y-0 left-0 bg-accent/20" style={{ width: `${(100 * position) / days}%` }} />
          {timeline.visits.map((day, i) => (
            <span key={i} className={`absolute top-1/2 h-3 w-[2px] -translate-y-1/2 rounded-full ${day <= position ? 'bg-accent' : 'bg-border-strong'}`} style={{ left: `${(100 * day) / days}%` }} />
          ))}
        </div>
        <div aria-hidden="true" className="absolute -top-1 h-10 w-1.5 -translate-x-1/2 rounded-full bg-ink shadow-[0_0_18px_var(--accent)]" style={{ left: `${(100 * position) / days}%` }} />
        {months.map(({ at: left, name }) => (
          <span key={left} aria-hidden="true" className="absolute bottom-0 -translate-x-1/2 text-[12px] text-ink-muted" style={{ left: `${100 * left}%` }}>{name}</span>
        ))}
        <input type="range" min={0} max={days} step={1} value={Math.round(position)} aria-label="Day" aria-valuetext={dateLabel(at.date)}
          onPointerDown={stop} onChange={(e) => { stop(); setPosition(Number(e.target.value)) }}
          className="peer scrub absolute inset-x-0 -top-1 h-11 w-full cursor-ew-resize opacity-0" />
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-1 h-10 rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-accent" />
      </div>
      {Object.keys(timeline.tape).length > 0 && <p className="mt-2 text-[13px] text-ink-muted">The body follows your tape readings and fills in the days between them.</p>}
    </section>
  )
}

function Figure({ label, value, format }: { label: string; value: number | null; format: (value: number) => string }) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end">
      <dt className="mt-1 text-[13px] leading-tight text-ink-secondary">{label}</dt>
      <dd className="text-[34px] leading-none font-light tracking-[-0.05em] text-ink">{value === null ? '—' : <Roll value={value} format={format} />}</dd>
    </div>
  )
}
