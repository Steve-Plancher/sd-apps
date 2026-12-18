import { ChevronRight, Moon, Ruler, Scale, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { BackLink, focus, panel, secondary } from '@/body/components/measure/fields'
import { ProfileEditor } from '@/body/components/measure/profile-editor'
import { ParentNote } from '@/body/components/measure/profile-fields'
import { ReadingLog, TapeLog } from '@/body/components/measure/reading-log'
import { SleepLog } from '@/body/components/measure/sleep-log'
import { estimateBody } from '@/body/lib/body-fat'
import { dateLabel, latest, tapeDue } from '@/body/lib/measure'
import { tidy } from '@/body/lib/units'
import { ageOn, dayKey } from '@/body/lib/week'
import { bodyHref, bodyHrefTo } from '@/body/router'
import { useProfile, useRecords } from '@/body/store'
import { TAPE_SITES, type Profile, type Reading } from '@/body/types'
import { PageTitle } from '@/components/layout/app-shell'
import type { DayKey } from '@/lib/dates'

type Area = 'sleep' | 'weight' | 'tape'
const AREA_LABELS: Record<Area, string> = { sleep: 'Sleep', weight: 'Weight', tape: 'Tape measurements' }

export function BodyView({ id }: { id?: string }) {
  const profile = useProfile()
  if (!profile) {
    return (
      <>
        <PageTitle title="Body" />
        <p className={`${panel} text-ink-secondary`}>Finish Body setup to start logging.</p>
      </>
    )
  }

  const today = dayKey()
  switch (id) {
    case 'profile':
      return (
        <>
          <BackLink href={bodyHref.body}>Body</BackLink>
          <PageTitle title="Body profile" subtitle="Changes save as you go." />
          <ProfileEditor key={profile.id} profile={profile} />
        </>
      )
    case 'sleep':
    case 'weight':
    case 'tape':
      return (
        <>
          <BackLink href={bodyHref.body}>Body</BackLink>
          <PageTitle title={AREA_LABELS[id]} />
          {id === 'sleep' && <SleepLog today={today} />}
          {id === 'weight' && <ReadingLog site="weight" profile={profile} today={today} />}
          {id === 'tape' && <TapeLog profile={profile} today={today} />}
        </>
      )
    default:
      return <Overview profile={profile} today={today} />
  }
}

function Overview({ profile, today }: { profile: Profile; today: DayKey }) {
  const readings = useRecords('reading')
  const sleep = useRecords('sleep')
  const lastSleep = sleep.reduce<(typeof sleep)[number] | undefined>(
    (last, entry) => !last || entry.date >= last.date ? entry : last, undefined,
  )
  const weight = latest(readings, 'weight')
  const tape = readings.reduce<Reading | undefined>((last, entry) => {
    return entry.site !== 'weight' && (!last || entry.date >= last.date) ? entry : last
  }, undefined)
  const due = tapeDue(readings, profile, today)

  return (
    <>
      <PageTitle title="Body" action={<a href={bodyHrefTo('body', 'profile')} className={secondary}>Edit profile</a>} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <QuickCard area="sleep" icon={Moon} date={lastSleep?.date}
          value={lastSleep && <>{lastSleep.hours} h <span className="text-[14px] font-semibold text-ink-muted">· {lastSleep.quality}/5</span></>} />
        <QuickCard area="weight" icon={Scale} date={weight?.date} value={weight && `${weight.value} ${weight.unit}`} />
        <QuickCard area="tape" icon={Ruler} date={tape?.date} due={due}
          value={tape && `${TAPE_SITES.filter((site) => latest(readings, site)).length} of ${TAPE_SITES.length} measured`} />
      </div>
      <div className="mt-4" aria-live="polite">
        {ageOn(profile.birthday, dayKey()) < 18 ? <ParentNote /> : <BodyEstimate readings={readings} profile={profile} />}
      </div>
    </>
  )
}

function QuickCard({ area, icon: Icon, date, value, due }: {
  area: Area
  icon: LucideIcon
  date?: DayKey
  value?: ReactNode
  due?: boolean
}) {
  return (
    <a href={bodyHrefTo('body', area)}
      className={`${panel} ${focus} grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 hover:bg-surface-2 ${due ? 'border-accent' : ''}`}>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${due ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-accent'}`}>
        <Icon size={21} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h2 className="text-[14px] font-semibold text-ink-secondary">{AREA_LABELS[area]}</h2>
        <p className="break-words text-[18px] leading-snug font-bold text-ink tabular-nums">{value ?? 'No entries yet'}</p>
        {due && <p className="text-[14px] font-semibold text-accent">Due this month</p>}
        {date && <time dateTime={date} className="text-[14px] text-ink-muted">{dateLabel(date)}</time>}
      </div>
      <ChevronRight size={18} className="text-accent" aria-hidden="true" />
    </a>
  )
}

function BodyEstimate({ readings, profile }: { readings: Reading[]; profile: Profile }) {
  const estimate = estimateBody(readings, profile)
  return (
    <section className={panel}>
      <h2 className="text-[16px] font-bold text-ink">Estimated body fat</h2>
      {estimate ? (
        <>
          <p className="mt-1 text-[30px] leading-tight font-bold tracking-tight text-ink tabular-nums">
            {tidy(Math.max(0, estimate.low))}–{tidy(estimate.high)}%
          </p>
          <p className="mt-1 text-[15px] text-ink-secondary">
            Lean mass estimate · {tidy(estimate.leanMass)} {estimate.unit}
          </p>
          <time dateTime={estimate.asOf} className="text-[14px] text-ink-muted">{dateLabel(estimate.asOf)}</time>
        </>
      ) : (
        <p className="mt-1 text-[15px] text-ink-muted">An estimate will appear when your measurements can be used.</p>
      )}
      <details className="mt-2">
        <summary className={`${focus} min-h-11 cursor-pointer py-3 text-[15px] font-semibold text-accent`}>How this is worked out</summary>
        <p className="text-[15px] text-ink-secondary">
          The US Navy method uses your height and your latest waist and neck readings
          {profile.bodyModel === 'female' && ', plus hips'}. The range goes about four percentage points each way.
          The lean mass estimate uses your latest weight and includes bone and water.
        </p>
      </details>
    </section>
  )
}
