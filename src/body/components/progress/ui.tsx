import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { bodyHref, bodyHrefTo } from '@/body/router'
import { formatDay, type DateRange } from '@/body/lib/progress'
import { Spark } from './spark'
import type { DayKey } from '@/lib/dates'

export const panel = 'glass rounded-[26px]'
export const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
export const input = `min-h-11 w-full min-w-0 rounded-xl border border-border-strong bg-surface-2 px-3 text-base text-ink ${focus}`
export const button = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border-strong px-3 text-[15px] font-semibold text-ink disabled:opacity-50 ${focus}`
export const primary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-3 text-[15px] font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50 ${focus}`
export const sparse = 'Not enough data yet'

export function BackLink({ workouts = false }: { workouts?: boolean }) {
  return <a href={workouts ? bodyHrefTo('progress', 'workouts') : bodyHref.progress}
    className={`glass mb-2 ml-1 inline-flex min-h-11 items-center gap-1 rounded-full pr-4 pl-2.5 text-[15px] font-semibold text-accent print:hidden ${focus}`}>
    <ChevronLeft size={19} aria-hidden="true" /> {workouts ? 'Workout history' : 'Progress'}
  </a>
}

export function ProgressLink({ area, title, detail, icon: Icon, values }: { area: string; title: string; detail?: string; icon: LucideIcon; values?: number[] }) {
  return <a href={bodyHrefTo('progress', area)} className={`flex min-h-[72px] items-center gap-3 rounded-[20px] px-2.5 py-2 hover:bg-surface-2 ${focus}`}>
    <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface-2 text-accent"><Icon size={21} aria-hidden="true" /></span>
    <span className="min-w-0 flex-1">
      <span className="block text-[17px] font-semibold tracking-tight text-ink">{title}</span>
      {detail && <span className="mt-0.5 block text-[14px] leading-snug text-ink-secondary">{detail}</span>}
    </span>
    {values && <Spark values={values} />}
    <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-ink-muted" />
  </a>
}

export function RangeFields({ range, onChange, today }: { range: DateRange; onChange: (range: DateRange) => void; today: DayKey }) {
  return <fieldset className="grid min-w-0 grid-cols-2 gap-2">
    <legend className="mb-2 text-[14px] font-semibold text-ink">Date range</legend>
    <label className="grid min-w-0 gap-1 text-[14px] text-ink-secondary">From
      <input type="date" max={today} value={range.from} onChange={(e) => onChange({ ...range, from: e.target.value })} className={input} />
    </label>
    <label className="grid min-w-0 gap-1 text-[14px] text-ink-secondary">Through
      <input type="date" max={today} value={range.through} onChange={(e) => onChange({ ...range, through: e.target.value })} className={input} />
    </label>
    <p className="col-span-2 text-[13px] text-ink-muted">Leave either date blank to keep that end open.</p>
  </fieldset>
}

export function DataList({ rows }: { rows: { date: DayKey; value: ReactNode }[] }) {
  if (!rows.length) return null
  return <details className="mt-3 border-t border-border">
    <summary className={`min-h-11 cursor-pointer rounded-lg py-3 text-[15px] font-semibold text-accent ${focus}`}>View data</summary>
    <dl className="divide-y divide-border border-t border-border">
      {[...rows].reverse().map(({ date, value }, i) => <div key={`${date}-${i}`} className="grid grid-cols-[minmax(5rem,auto)_1fr] gap-3 py-2 text-[14px]">
        <dt className="text-ink-secondary">{formatDay(date)}</dt><dd className="text-right text-ink tabular-nums">{value}</dd>
      </div>)}
    </dl>
  </details>
}
