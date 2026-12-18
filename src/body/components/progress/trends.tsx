import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { EXERCISE_BY_ID } from '@/body/data/exercises'
import { isAssisted } from '@/body/lib/coach'
import { average, fatRange, formatDay, sampleCount, sizeChange, strengthComparison, strengthLabel, strengthVisits, TAPE_LABELS, visitWeeks, type progressData } from '@/body/lib/progress'
import { mainMuscles } from '@/body/lib/home'
import { tidy } from '@/body/lib/units'
import { useCue, type Cue } from '@/body/stage'
import type { Rec, TapeSite, WeightUnit } from '@/body/types'
import type { ChartPoint } from './chart'
import { DataList, input, panel, sparse } from './ui'

const Chart = lazy(() => import('./chart'))
const name = (id: string) => EXERCISE_BY_ID[id]?.name ?? id
type Data = ReturnType<typeof progressData>
type Weeks = ReturnType<typeof visitWeeks>

export function VisitBars({ weeks, target, compact = false }: { weeks: Weeks; target?: number; compact?: boolean }) {
  const max = Math.max(1, target ?? 0, ...weeks.map((week) => week.full + week.short))
  return <div aria-hidden="true" className={`relative grid grid-cols-8 items-end gap-2 ${compact ? 'h-12' : 'h-28 split:gap-4'}`}>
    {target != null && target > 0 && <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border-strong" style={{ bottom: `${100 * target / max}%` }} />}
    {weeks.map(({ date, full, short }) => <div key={date} className="flex h-full flex-col justify-end overflow-hidden rounded-t-md">
      <div className="bg-accent-soft" style={{ height: `${100 * short / max}%` }} />
      <div className="bg-accent" style={{ height: `${100 * full / max}%` }} />
      {full + short === 0 && <div className="h-0.5 bg-border" />}
    </div>)}
  </div>
}

export function VisitsTrend({ weeks, target }: { weeks: Weeks; target?: number }) {
  const week = weeks.at(-1)!
  return <section aria-label="Visits over the last eight weeks" className={`${panel} p-5`}>
    <p className="font-bold text-ink">{week.full + week.short}{target ? ` of ${target}` : ''} visits this week</p>
    <p className="mt-1 text-[14px] text-ink-secondary">{week.full} full · {week.short} short</p>
    <div className="my-4"><VisitBars weeks={weeks} target={target} /></div>
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-secondary" aria-hidden="true">
      <span><span className="mr-1 inline-block size-2.5 rounded-sm bg-accent" />Full</span>
      <span><span className="mr-1 inline-block size-2.5 rounded-sm bg-accent-soft" />Short</span>
      {!!target && <span><span className="mr-1 inline-block w-3 align-middle border-t border-dashed border-border-strong" />Current goal</span>}
    </div>
    <p className="mt-3 text-[14px] text-ink-secondary">Eight weeks ending this week. Weeks start Monday.</p>
    <DataList rows={weeks.map(({ date, full, short }) => ({ date, value: `${full} full · ${short} short` }))} />
  </section>
}

function TrendPanel({ label, description, points, rows, secondary, range }: {
  label: string; description: ReactNode; points: ChartPoint[]; rows: { date: string; value: ReactNode }[]; secondary?: boolean; range?: boolean
}) {
  return <section aria-label={label} className={`${panel} p-5`}>
    <p aria-live="polite" className="text-[22px] leading-tight font-semibold tracking-[-0.02em] text-ink">{description}</p>
    {points.length >= 3 && <Suspense fallback={null}><Chart points={points} secondary={secondary} range={range} /></Suspense>}
    <DataList rows={rows} />
  </section>
}

export function StrengthTrend({ workouts, unit }: { workouts: Rec<'workout'>[]; unit: WeightUnit }) {
  const visits = strengthVisits(workouts, unit)
    const ids = [...visits.keys()].sort((a, b) => name(a).localeCompare(name(b)))
  const [selected, setSelected] = useState('')
  const id = ids.includes(selected) ? selected : ids.find((key) => strengthComparison(visits.get(key) ?? [], key).length > 0) ?? ids[0]
  useCue(useMemo<Cue>(() => ({
    focus: mainMuscles(id)[0] ?? 'body', highlight: Object.fromEntries(mainMuscles(id).map((m) => [m, 1])), label: `3D body showing what ${id ? name(id) : 'an exercise'} works.`,
  }), [id]))
  const total = visits.get(id)?.length ?? 0
  const points = strengthComparison(visits.get(id) ?? [], id)
  const assisted = isAssisted(id)
  const label = (point: (typeof points)[number]) => strengthLabel(point, unit, assisted)
  const first = points[0]
  const last = points.at(-1)
  return <div className="space-y-3">
    {id && <label className="grid gap-1 text-[14px] font-semibold text-ink-secondary">Exercise
      <select className={input} value={id} onChange={(e) => setSelected(e.target.value)}>
        {ids.map((key) => <option key={key} value={key}>{name(key)}</option>)}
      </select>
    </label>}
    <TrendPanel label="Strength trend" points={points} description={<>
      {first && last ? `${label(first)} to ${label(last)} at similar effort` : total < 3 ? sparse : 'There isn’t a fair comparison yet.'}
      <span className="mt-1.5 block text-[14px] leading-normal font-normal tracking-normal text-ink-secondary">
        {points.length ? `${sampleCount(points.length, 'comparable visit')} · Same reps, with reps left within one.` : 'Comparisons need three visits with the same reps and similar recorded effort.'}
      </span>
    </>} rows={points.map((p) => ({ date: p.date, value: `${label(p)} · ${p.repsLeft} left` }))} />
  </div>
}

export function WeightTrend({ data }: { data: Data }) {
  const last = data.weight.at(-1)
  return <TrendPanel label="Weight trend" points={data.weight} secondary description={<>
    {data.weight.length < 3 || !last ? sparse : `${tidy(last.value)} ${data.weightUnit} on ${formatDay(last.date)}`}
    <span className="mt-1.5 block text-[14px] leading-normal font-normal tracking-normal text-ink-secondary">{sampleCount(data.weight.length, 'day')} with readings. The dashed line is a 7-day average using the readings available.</span>
  </>} rows={data.weight.map((point) => ({ date: point.date, value: `${tidy(point.value)} ${data.weightUnit} · ${tidy(point.average)} ${data.weightUnit} avg` }))} />
}

export function TapeTrend({ data }: { data: Data }) {
  const [selected, setSelected] = useState<TapeSite | ''>('')
  const site = selected || data.tape.find(({ points }) => points.length)?.site || 'waist'
  const points = data.tape.find((entry) => entry.site === site)?.points ?? []
  const change = sizeChange(points, data.lengthUnit)
  useCue(useMemo<Cue>(() => ({ focus: site, rings: [{ site, trend: 'same' }], label: `3D body with a ring at the ${TAPE_LABELS[site].toLowerCase()}.` }), [site]))
  return <div className="space-y-3">
    <label className="grid gap-1 text-[14px] font-semibold text-ink-secondary">Tape site
      <select className={input} value={site} onChange={(e) => setSelected(e.target.value as TapeSite)}>
        {data.tape.map(({ site }) => <option key={site} value={site}>{TAPE_LABELS[site]}</option>)}
      </select>
    </label>
    <TrendPanel label={`${TAPE_LABELS[site]} trend`} points={points} description={<>
      {points.length < 3 ? sparse : change}
      <span className="mt-1.5 block text-[14px] leading-normal font-normal tracking-normal text-ink-secondary">{sampleCount(points.length, 'day')} with readings.</span>
    </>} rows={points.map((p) => ({ date: p.date, value: `${tidy(p.value)} ${data.lengthUnit}` }))} />
  </div>
}

export function FatTrend({ data }: { data: Data }) {
  const last = data.fat.at(-1)
  return <TrendPanel label="Body fat estimate over time" points={data.fat.map((p) => ({ date: p.date, band: [p.low, p.high] }))} range description={<>
    {last ? `${fatRange(last.low, last.high)} on ${formatDay(last.date)}` : sparse}
    <span className="mt-1.5 block text-[14px] leading-normal font-normal tracking-normal text-ink-secondary">{sampleCount(data.fat.length, 'day')} with estimates.{last && data.fat.length < 3 ? ` ${sparse} for a trend.` : ''}</span>
  </>} rows={data.fat.map((p) => ({ date: p.date, value: fatRange(p.low, p.high) }))} />
}

export function NutritionTrend({ data }: { data: Data }) {
  const [metric, setMetric] = useState<'calories' | 'protein'>('calories')
  const unit = metric === 'calories' ? 'kcal' : 'g protein'
  const stats = average(data.nutrition.map((d) => d[metric]))
  const describe = (value: number | null) => value == null ? 'Missing' : `${tidy(value)} ${unit} estimate`
  return <div className="space-y-3">
    <label className="grid gap-1 text-[14px] font-semibold text-ink-secondary">Nutrition measure
      <select className={input} value={metric} onChange={(e) => setMetric(e.target.value as typeof metric)}>
        <option value="calories">Calories</option><option value="protein">Protein</option>
      </select>
    </label>
    <TrendPanel label="Nutrition trend" points={stats.count >= 3 ? data.nutrition.map((p) => ({ date: p.date, value: p[metric] })) : []} description={<>
      {stats.value == null ? sparse : `${describe(stats.value)} per day on average`}
      <span className="mt-1.5 block text-[14px] leading-normal font-normal tracking-normal text-ink-secondary">{sampleCount(stats.count, 'day')} with values out of {sampleCount(data.nutrition.length, 'logged day')}. Averages use available values.</span>
      {stats.value != null && stats.count < 3 && <span className="block text-[14px] leading-normal font-normal tracking-normal text-ink-secondary">{sparse} for a trend.</span>}
    </>} rows={data.nutrition.map((p) => ({ date: p.date, value: `${describe(p[metric])}${p.incomplete && p[metric] != null ? ' · some values missing' : ''}` }))} />
  </div>
}

export function SleepTrend({ data }: { data: Data }) {
  const [metric, setMetric] = useState<'hours' | 'quality'>('hours')
  const stats = average(data.sleep.map((p) => p[metric]))
  const unit = metric === 'hours' ? ' h' : '/5'
  return <div className="space-y-3">
    <label className="grid gap-1 text-[14px] font-semibold text-ink-secondary">Sleep measure
      <select className={input} value={metric} onChange={(e) => setMetric(e.target.value as typeof metric)}>
        <option value="hours">Hours</option><option value="quality">Quality</option>
      </select>
    </label>
    <TrendPanel label="Sleep trend" points={stats.count >= 3 ? data.sleep.map((p) => ({ date: p.date, value: p[metric] ?? null })) : []} description={<>
      {stats.value == null ? sparse : `${tidy(stats.value)}${unit} on average`}
      <span className="mt-1.5 block text-[14px] leading-normal font-normal tracking-normal text-ink-secondary">{sampleCount(stats.count, 'night')} with {metric} recorded.{stats.count > 0 && stats.count < 3 ? ` ${sparse} for a trend.` : ''}</span>
    </>} rows={data.sleep.map((p) => ({ date: p.date, value: `${p.hours == null ? 'Hours missing' : `${tidy(p.hours)} h`} · ${p.quality == null ? 'Quality missing' : `${p.quality}/5 quality`}` }))} />
  </div>
}
