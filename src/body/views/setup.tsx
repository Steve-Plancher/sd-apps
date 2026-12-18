import { useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { MeasurementField } from '@/body/components/measure/fields'
import {
  BirthdayAnswer, GenderAnswer, GoalAnswer, HeightAnswer, ModelAnswer, SafetyAnswer, WeekAnswer, WeightAnswer,
} from '@/body/components/setup/answers'
import {
  QUESTION, SITES, heightUnits, isTapeSite, readDraft, readingsFor, stepError, stepsFor, weightText, type Draft, type Step,
} from '@/body/components/setup/draft'
import { SetupScreen } from '@/body/components/setup/screen'
import { STARTER } from '@/body/data/starter'
import { highlightFor } from '@/body/lib/home'
import { SITE_LABELS, dateLabel, decimal, positive, profileAnswers, type ProfileDraft } from '@/body/lib/measure'
import { dayKey, nextMonthStart } from '@/body/lib/week'
import { stage, useCue, type Cue } from '@/body/stage'
import { newId, useLocalDay, useStore, type BodyStore } from '@/body/store'
import type { LengthUnit, Reading } from '@/body/types'

const STARTER_CUE: Cue = { focus: 'body', highlight: highlightFor(STARTER.items), label: '3D body showing the muscles in your first workout.' }
const SAVE_ERROR = 'Your setup could not be saved on this device. Please try again.'

function cueFor(step: Step): Cue {
  if (isTapeSite(step)) return { focus: step, rings: [{ site: step, trend: 'same' }], label: `3D body showing where to measure your ${SITE_LABELS[step].toLowerCase()}.` }
  if (step === 'welcome' || step === 'goal') return STARTER_CUE
  return step === 'safety' ? { focus: 'torso', label: '3D body showing the upper body.' } : { focus: 'body' }
}

async function saveAnswers(store: BodyStore, next: Draft, attempt: NonNullable<Draft['attempt']>, now: Date): Promise<boolean> {
  const readings = readingsFor(next, attempt.date)
  for (const reading of readings) {
    if (!await store.put('reading', attempt.ids[reading.site], reading)) return false
  }
  // A prior attempt can have saved a reading that the person has since skipped.
  if (next.attempt) {
    for (const { id, site } of store.all('reading')) {
      if (id === attempt.ids[site] && !readings.some((reading) => reading.site === site) && !await store.remove('reading', id)) return false
    }
  }
  return store.put('profile', 'profile', { ...profileAnswers(next.profile), completedAt: now.toISOString() })
}

export function SetupView({ userId }: { userId: string }) {
  const store = useStore()
  const today = useLocalDay()
  const still = useReducedMotion()
  const key = `sdbt:${userId}:setup-draft-v3`
  const previousKey = `sdbt:${userId}:setup-draft-v2`
  const [draft, setDraft] = useState(() => readDraft(key, previousKey))
  const latest = useRef(draft)
  const pending = useRef<number | undefined>(undefined)
  const savingNow = useRef(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [draftWarning, setDraftWarning] = useState('')
  const [slide, setSlide] = useState(0)
  const { step, profile, measurements } = draft
  const path = stepsFor(draft)
  const index = path.indexOf(step)
  const tapeSite = isTapeSite(step) ? step : undefined
  const site = step === 'weight' ? step : tapeSite
  const field = tapeSite ? measurements[tapeSite] : undefined
  const tapeUnit = field?.value ? field.unit : profile.lengthUnit
  const last = tapeSite && index === path.length - 1
  useCue(useMemo(() => cueFor(step), [step]))
  useEffect(() => () => window.clearTimeout(pending.current), [])

  function remember(next: Draft) {
    latest.current = next
    setDraft(next)
    setError('')
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setDraftWarning('')
    } catch {
      setDraftWarning('Your answers may be lost if you close this page.')
    }
  }

  function move(next: Draft, to: Step, direction: 1 | -1) {
    setSlide(direction * 24)
    remember({ ...next, step: to })
  }

  function edit(change: (current: Draft) => Draft) {
    const current = latest.current
    if (current.step === step && !savingNow.current) remember(change(current))
  }

  function updateProfile(patch: Partial<ProfileDraft>) {
    edit((current) => ({ ...current, profile: { ...current.profile, ...patch } }))
  }

  function changeUnits(unit: LengthUnit) {
    edit((current) => {
      if (unit === current.profile.lengthUnit) return current
      const profile = { ...current.profile, ...heightUnits(current.profile, unit) }
      const weight = current.measurements.weight
      const value = decimal(weight?.value ?? '')
      if (!weight || !positive(value)) return { ...current, profile }
      const text = weightText({ ...current, profile })
      return { ...current, profile, measurements: { ...current.measurements, weight: { value: text, unit: profile.weightUnit } } }
    })
  }

  function record(site: Reading['site'], value: string, unit: Reading['unit']) {
    edit((current) => ({ ...current, measurements: { ...current.measurements, [site]: { value, unit } } }))
  }

  async function finish(next: Draft) {
    if (savingNow.current) return
    const invalid = stepsFor(next).find((step) => stepError(next, step))
    if (invalid) {
      move(next, invalid, -1)
      setError(stepError(next, invalid))
      return
    }
    savingNow.current = true
    setSaving(true)
    const now = new Date()
    const attempt = next.attempt ?? {
      date: dayKey(now),
      ids: Object.fromEntries(SITES.map((site) => [site, newId()])) as NonNullable<Draft['attempt']>['ids'],
    }
    remember({ ...next, attempt })
    if (!await saveAnswers(store, next, attempt, now)) {
      savingNow.current = false
      setSaving(false)
      setError(SAVE_ERROR)
      return
    }
    try {
      for (const savedKey of [key, previousKey]) {
        localStorage.removeItem(savedKey)
        sessionStorage.removeItem(savedKey)
      }
    } catch {
      // The profile is already saved.
    }
    location.hash = '#/body/home'
    window.setTimeout(() => { if (location.hash === '#/body/home') stage.sweep(true) }, 600)
  }

  function advance(next: Draft) {
    window.clearTimeout(pending.current)
    const issue = stepError(next, step)
    if (issue) {
      setError(issue)
      return
    }
    const steps = stepsFor(next)
    const following = steps[steps.indexOf(step) + 1]
    if (following) move(next, following, 1)
    else void finish(next)
  }

  function pick(patch: Partial<ProfileDraft>) {
    const current = latest.current
    if (current.step !== step || savingNow.current) return
    const next = { ...current, goalPicked: step === 'goal' || current.goalPicked, profile: { ...current.profile, ...patch } }
    window.clearTimeout(pending.current)
    remember(next)
    if (still) advance(next)
    else pending.current = window.setTimeout(() => advance(next), 250)
  }

  function submit() {
    const current = latest.current
    if (current.step !== step || savingNow.current) return
    if (step === 'tape') return advance({ ...current, measureNow: true })
    if (step === 'safety') return advance({ ...current, profile: { ...current.profile, safetyFlag: current.profile.safetyFlag ?? false } })
    if (!site) return advance(current)

    const value = site === 'weight' ? weightText(current) : current.measurements[site]?.value ?? ''
    if (!positive(decimal(value))) {
      setError('Enter a number greater than zero.')
      return
    }
    const unit = site === 'weight' ? current.profile.weightUnit : tapeUnit
    advance({ ...current, measurements: { ...current.measurements, [site]: { value, unit } } })
  }

  function skipReading() {
    const current = latest.current
    if (!site || current.step !== step || savingNow.current) return
    const measurements = { ...current.measurements }
    delete measurements[site]
    advance({ ...current, measurements })
  }

  let answer: ReactNode
  let primary = last ? 'Finish setup' : 'Continue'
  let alternate: { label: string; run: () => void } | undefined
  let disabled = false
  switch (step) {
    case 'welcome':
      answer = <p className="text-[16px] text-ink-secondary">A few quick questions, about a minute. You can change every answer later.</p>
      primary = 'Start'
      break
    case 'goal':
      answer = <GoalAnswer value={draft.goalPicked ? profile.goal : ''} onPick={(goal) => pick({ goal })} />
      disabled = !draft.goalPicked
      break
    case 'gender':
      answer = <GenderAnswer value={profile.gender} onPick={(gender) => pick({
        gender, bodyModel: gender === 'other' ? (profile.gender === 'other' ? profile.bodyModel : '') : gender,
      })} />
      disabled = !profile.gender
      break
    case 'bodyModel':
      answer = <ModelAnswer value={profile.bodyModel} onPick={(bodyModel) => pick({ bodyModel })} />
      disabled = !profile.bodyModel
      break
    case 'birthday':
      answer = <BirthdayAnswer value={profile.birthday} today={today} onChange={(birthday) => updateProfile({ birthday })} />
      break
    case 'height':
      answer = <HeightAnswer profile={profile} update={updateProfile} changeUnits={changeUnits} />
      break
    case 'weight':
      answer = <WeightAnswer unit={profile.weightUnit} text={weightText(draft)} onChange={(value) => record('weight', value, profile.weightUnit)} />
      alternate = { label: 'Skip for now', run: skipReading }
      break
    case 'week':
      answer = <WeekAnswer profile={profile} update={updateProfile} daysEdited={draft.daysEdited}
        editDays={(likelyDays) => edit((current) => ({ ...current, daysEdited: true, profile: { ...current.profile, likelyDays } }))} />
      break
    case 'safety':
      answer = <SafetyAnswer flagged={profile.safetyFlag === true} />
      if (profile.safetyFlag) {
        alternate = { label: 'No, none of these', run: () => {
          const current = latest.current
          advance({ ...current, profile: { ...current.profile, safetyFlag: false } })
        } }
      } else {
        primary = 'No, none of these'
        alternate = { label: 'Yes, something applies', run: () => updateProfile({ safetyFlag: true }) }
      }
      break
    case 'tape':
      answer = <p className="text-[16px] text-ink-secondary">A tape measure shapes the 3D body like yours. It takes about five minutes, and mornings before eating are best.</p>
      primary = 'Measure now'
      alternate = { label: `Remind me on ${dateLabel(nextMonthStart(today))}`, run: () => void finish({ ...latest.current, measureNow: false }) }
      break
    default:
      answer = <MeasurementField site={step} unit={tapeUnit} model={profile.bodyModel || 'male'} value={field?.value ?? ''}
        onChange={(value) => record(step, value, tapeUnit)} />
      alternate = { label: 'Skip this one', run: skipReading }
  }

  return (
    <SetupScreen step={step} title={isTapeSite(step) ? SITE_LABELS[step] : QUESTION[step]} number={index + 1} total={path.length}
      slide={slide} submit={submit} primary={primary} alternate={alternate} disabled={disabled} saving={saving}
      safetyNote={step === 'safety' && profile.safetyFlag === true}
      error={error} draftWarning={draftWarning} back={index > 0 ? () => {
        window.clearTimeout(pending.current)
        move(latest.current, path[index - 1], -1)
      } : undefined}>
      {answer}
    </SetupScreen>
  )
}
