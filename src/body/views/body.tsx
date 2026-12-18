import { Camera, ChevronRight, Moon, Ruler, Scale, type LucideIcon } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { BackLink, focus, panel, secondary } from '@/body/components/measure/fields'
import { ProgressPhotos } from '@/body/components/measure/photos'
import { ProfileEditor } from '@/body/components/measure/profile-editor'
import { ParentNote } from '@/body/components/measure/profile-fields'
import { ReadingLog, TapeLog } from '@/body/components/measure/reading-log'
import { SleepLog } from '@/body/components/measure/sleep-log'
import { useToday } from '@/body/components/measure/use-today'
import { estimateBody } from '@/body/lib/body-fat'
import { dateLabel, latest, newestFirst, tapeDue } from '@/body/lib/measure'
import { tidy } from '@/body/lib/units'
import { ageOn } from '@/body/lib/week'
import { bodyHref, bodyHrefTo } from '@/body/router'
import { useProfile, useRecords } from '@/body/store'
import { TAPE_SITES, type Profile, type Reading } from '@/body/types'
import { PageTitle } from '@/body/shell'
import { ALL_RINGS, useCue, type Cue } from '@/body/stage'
import type { DayKey } from '@/lib/dates'

type Area = 'sleep' | 'weight' | 'tape' | 'photos'
const AREA_LABELS: Record<Area, string> = { sleep: 'Sleep', weight: 'Weight', tape: 'Tape measurements', photos: 'Progress photos' }

export function BodyView({ id }: { id?: string }) {
  const profile = useProfile()
  const today = useToday()
  if (!profile) {
    return (
      <>
        <PageTitle title="Body" />
        <p className={`${panel} text-ink-secondary`}>Finish Body setup to start logging.</p>
      </>
    )
  }

  switch (id) {
    case 'profile':
      return (
        <>
          <BackLink href={bodyHref.body}>Body</BackLink>
          <PageTitle title="Body profile" subtitle="Changes save as you go." />
          <ProfileEditor key={profile.id} profile={profile} />
        </>
      )
    case 'photos':
      // Private pictures of a body aren't something to collect from a minor, even on their own phone.
      if (ageOn(profile.birthday, today) < 18) return <Overview profile={profile} today={today} />
      return (
        <>
          <BackLink href={bodyHref.body}>Body</BackLink>
          <PageTitle title={AREA_LABELS.photos} />
          <ProgressPhotos />
        </>
      )
    case 'sleep':
    case 'weight':
    case 'tape':
      return (
        <>
          <BackLink href={bodyHref.body}>Body</BackLink>
          <PageTitle window={id === 'tape' ? 'window' : undefined} title={AREA_LABELS[id]} />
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
  const lastSleep = newestFirst(sleep).find(({ date }) => date <= today)
  const throughToday = readings.filter(({ date }) => date <= today)
  const weight = latest(throughToday, 'weight')
  const tape = newestFirst(TAPE_SITES.flatMap((site) => latest(throughToday, site) ?? []))
  const due = tapeDue(readings, profile, today)
  const adult = !(ageOn(profile.birthday, today) < 18)
  const measured = tape.map(({ site }) => site).join()
  useCue(useMemo<Cue>(() => ({
    rings: ALL_RINGS.filter(({ site }) => measured.split(',').includes(site)), label: '3D body with a ring at each place you’ve measured.',
  }), [measured]))

  return (
    <>
      <PageTitle window="tall" title="Body" action={<a href={bodyHrefTo('body', 'profile')} className={secondary}>Edit profile</a>} />
      <div className="space-y-3">
        <section aria-label="Your logs" className="glass rounded-[26px] p-1.5">
          <LogRow area="sleep" icon={Moon} date={lastSleep?.date}
            value={lastSleep && <>{lastSleep.hours} h <span className="text-[15px] tracking-normal text-ink-secondary">{lastSleep.quality} of 5</span></>} />
          <LogRow area="weight" icon={Scale} date={weight?.date} value={weight && `${weight.value} ${weight.unit}`} />
          <LogRow area="tape" icon={Ruler} date={tape[0]?.date} due={due}
            value={tape.length ? `${tape.length} of ${TAPE_SITES.length} measured` : undefined} />
          {adult && <LogRow area="photos" icon={Camera} value="On this device only" />}
        </section>
        <div aria-live="polite">
          {adult ? <BodyEstimate readings={throughToday} profile={profile} today={today} /> : <ParentNote />}
        </div>
      </div>
    </>
  )
}

function LogRow({ area, icon: Icon, date, value, due }: { area: Area; icon: LucideIcon; date?: DayKey; value?: ReactNode; due?: boolean }) {
  return (
    <a href={bodyHrefTo('body', area)} className={`${focus} flex min-h-[76px] items-center gap-3 rounded-[20px] px-2.5 hover:bg-surface-2`}>
      <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${due ? 'bg-accent text-accent-ink' : 'bg-holo-back/60 text-accent'}`}>
        <Icon size={22} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] text-ink-secondary">{AREA_LABELS[area]}{due && <b className="text-accent"> is due this month</b>}</span>
        <span className="block text-[21px] leading-snug font-medium tracking-[-0.02em] break-words text-ink tabular-nums">{value ?? 'No entries yet'}</span>
      </span>
      {date && <time dateTime={date} className="shrink-0 text-[13px] text-ink-muted">{dateLabel(date)}</time>}
      <ChevronRight size={18} className="shrink-0 text-ink-muted" aria-hidden="true" />
    </a>
  )
}

function BodyEstimate({ readings, profile, today }: { readings: Reading[]; profile: Profile; today: DayKey }) {
  const estimate = estimateBody(readings, profile, today)
  return (
    <section className={panel}>
      <h2 className="text-[16px] font-bold text-ink">Estimated body fat</h2>
      {estimate ? (
        <>
          <p className="mt-2 text-[46px] leading-none font-light tracking-[-0.05em] text-ink">
            {tidy(estimate.low)}–{tidy(estimate.high)}%
          </p>
          <p className="mt-2.5 text-[15px] text-ink-secondary">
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
