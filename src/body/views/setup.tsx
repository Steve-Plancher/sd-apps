import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MeasurementField, panel, primary, secondary } from '@/body/components/measure/fields'
import {
  GoalFields, PersonalFields, SafetyFields, ScheduleFields,
} from '@/body/components/measure/profile-fields'
import { SITE_LABELS, dateLabel, decimal, personalError, positive, profileAnswers, profileDraft, scheduleError, type ProfileDraft } from '@/body/lib/measure'
import { dayKey, nextMonthStart } from '@/body/lib/week'
import { newId, useStore } from '@/body/store'
import { TAPE_SITES, type Reading } from '@/body/types'
import { PageTitle } from '@/components/layout/app-shell'
import type { DayKey } from '@/lib/dates'

type Measurement = { value: string; unit: Reading['unit'] }
type Measurements = Partial<Record<Reading['site'], Measurement>>
type Attempt = { date: DayKey; ids: Record<Reading['site'], string> }
type Draft = {
  step: number
  profile: ProfileDraft
  measurements: Measurements
  attempt?: Attempt
  /** Tape measurements can wait until the 1st of next month. */
  tapeLater?: boolean
}
const SITES = ['weight', ...TAPE_SITES] as const
const STEPS = [
  { title: 'Your goal' },
  { title: 'Gym visits' },
  { title: 'About you' },
  { title: 'Weight' },
  { title: 'Tape measurements', sites: TAPE_SITES.slice(0, 4) },
  { title: 'Tape measurements', sites: TAPE_SITES.slice(4) },
  { title: 'Safety check' },
]

function readDraft(key: string): Draft {
  try {
    // Earlier drafts lived in sessionStorage, which a closed tab forgets.
    const raw = localStorage.getItem(key) ?? sessionStorage.getItem(key)
    if (raw) {
      const draft = JSON.parse(raw) as Draft
      if (draft.profile && draft.measurements && Number.isInteger(draft.step) && draft.step >= 0 && draft.step < STEPS.length) {
        const attempt = draft.attempt && SITES.every((site) => typeof draft.attempt?.ids?.[site] === 'string') ? draft.attempt : undefined
        return { ...draft, profile: { ...profileDraft(), ...draft.profile }, attempt }
      }
    }
  } catch {
    // Setup is still usable when storage is unavailable.
  }
  return { step: 0, profile: profileDraft(), measurements: {} }
}

function missingMeasurement(values: Measurements, sites: readonly Reading['site'][]): string {
  const missing = sites.find((site) => !positive(decimal(values[site]?.value ?? '')))
  return missing ? `Enter a number greater than zero for ${SITE_LABELS[missing].toLowerCase()}.` : ''
}

function stepError(draft: Draft, step: number): string {
  if (step === 1) return scheduleError(draft.profile)
  if (step === 2) return personalError(draft.profile)
  if (step === 3) return missingMeasurement(draft.measurements, ['weight'])
  const sites = STEPS[step].sites
  if (sites) return draft.tapeLater ? '' : missingMeasurement(draft.measurements, sites)
  if (step === STEPS.length - 1 && typeof draft.profile.safetyFlag !== 'boolean') return 'Answer Yes or No to finish setup.'
  return ''
}

/** Mount inside the account's BodyStoreProvider before opening the Body tabs. */
export function SetupView({ userId }: { userId: string }) {
  const store = useStore()
  const key = `sdbt:${userId}:setup-draft-v2`
  const [draft, setDraft] = useState(() => readDraft(key))
  const [error, setError] = useState('')
  const [draftWarning, setDraftWarning] = useState('')
  const title = useRef<HTMLHeadingElement>(null)
  const { step, profile, measurements } = draft
  const last = step === STEPS.length - 1
  const sites = STEPS[step].sites

  useEffect(() => {
    title.current?.focus()
  }, [step])

  function remember(next: Draft) {
    setDraft(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setDraftWarning('')
    } catch {
      setDraftWarning('Your answers may be lost if you close this page.')
    }
  }

  function updateProfile(patch: Partial<ProfileDraft>) {
    remember({ ...draft, profile: { ...profile, ...patch } })
    setError('')
  }

  function measurementField(site: Reading['site']) {
    const field = measurements[site]
    const unit = field?.value ? field.unit : site === 'weight' ? profile.weightUnit : profile.lengthUnit
    return (
      <MeasurementField key={site} site={site} unit={unit} model={profile.bodyModel || 'male'}
        value={field?.value ?? ''} onChange={(value) => {
          remember({ ...draft, measurements: { ...measurements, [site]: { value, unit } } })
          setError('')
        }} />
    )
  }

  async function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const invalidStep = STEPS.findIndex((_, index) => index <= step && stepError(draft, index))
    if (invalidStep >= 0) {
      if (invalidStep !== step) remember({ ...draft, step: invalidStep })
      setError(stepError(draft, invalidStep))
      return
    }
    setError('')
    if (!last) {
      remember({ ...draft, step: step + 1 })
      return
    }

    const now = new Date()
    const attempt = draft.attempt ?? {
      date: dayKey(now),
      ids: Object.fromEntries(SITES.map((site) => [site, newId()])) as Attempt['ids'],
    }
    remember({ ...draft, attempt })
    for (const site of SITES) {
      const field = measurements[site]
      if (!field || !positive(decimal(field.value))) continue
      const saved = await store.put('reading', attempt.ids[site], {
        site, value: decimal(field.value), date: attempt.date, unit: field.unit,
      })
      if (!saved) {
        setError('Your setup could not be saved on this device. Free some space, then try again.')
        return
      }
    }
    if (!await store.put('profile', 'profile', { ...profileAnswers(profile), completedAt: now.toISOString() })) {
      setError('Your setup could not be saved on this device. Free some space, then try again.')
      return
    }
    try {
      localStorage.removeItem(key)
      sessionStorage.removeItem(key)
    } catch {
      // The profile is already saved.
    }
  }

  return (
    <div className="mx-auto w-full max-w-lg">
      <PageTitle title="Set up Body" />
      <div className="mb-4">
        <label htmlFor="setup-progress" className="text-[14px] font-semibold text-ink-secondary">
          Step {step + 1} of {STEPS.length}
        </label>
        <progress id="setup-progress" value={step + 1} max={STEPS.length}
          className="mt-1 block h-2 w-full overflow-hidden rounded-full border-0 bg-surface-2 [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-surface-2 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-accent" />
      </div>

      <form className={panel} onSubmit={(event) => void next(event)} noValidate>
        <h2 ref={title} tabIndex={-1} className="mb-4 outline-none text-[22px] font-bold tracking-tight text-ink">
          {STEPS[step].title}
        </h2>
        <div className="space-y-3">
          {step === 0 && <GoalFields draft={profile} update={updateProfile} />}
          {step === 1 && <ScheduleFields draft={profile} update={updateProfile} />}
          {step === 2 && <PersonalFields draft={profile} update={updateProfile} />}
          {step === 3 && measurementField('weight')}
          {sites && (
            <div className="rounded-xl bg-surface-2 p-3 text-[15px] text-ink-secondary">
              <p>Measure first thing in the morning, before you eat, for the most accurate numbers.</p>
              <button type="button" className={`${secondary} mt-1 -ml-3`} onClick={() => {
                setError('')
                remember({ ...draft, tapeLater: true, step: STEPS.length - 1 })
              }}>Skip until {dateLabel(nextMonthStart(dayKey()))}</button>
            </div>
          )}
          {sites?.map(measurementField)}
          {last && <SafetyFields draft={profile} update={updateProfile} />}
        </div>
        {error && <p role="alert" className="mt-3 text-[15px] font-semibold text-critical">{error}</p>}
        <div className="mt-5 flex justify-between gap-3">
          {step > 0 && (
            <button type="button" className={secondary} onClick={() => {
              setError('')
              remember({ ...draft, step: step - 1 })
            }}>Back</button>
          )}
          <button type="submit" className={`${primary} ml-auto`}>{last ? 'Finish setup' : 'Continue'}</button>
        </div>
        {draftWarning && <p role="status" className="mt-3 text-[14px] text-ink-secondary">{draftWarning}</p>}
      </form>
    </div>
  )
}
