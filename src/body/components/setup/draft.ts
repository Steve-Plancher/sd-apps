import {
  decimal, heightInCm, personalError, positive, profileDraft, scheduleError, validDay, wholeHeightInches, type ProfileDraft,
} from '@/body/lib/measure'
import { convertWeight, tidy } from '@/body/lib/units'
import { ageOn, dayKey } from '@/body/lib/week'
import { TAPE_SITES, type LengthUnit, type Reading, type TapeSite } from '@/body/types'
import type { DayKey } from '@/lib/dates'

export const QUESTION = {
  welcome: "Let's set up SDBT",
  goal: 'What do you want most?',
  gender: 'Which are you?',
  bodyModel: 'Which 3D body should the app show?',
  birthday: 'When were you born?',
  height: 'How tall are you?',
  weight: 'What do you weigh?',
  week: 'What does a good week look like?',
  safety: 'Anything we should know first?',
  tape: 'Want to measure yourself now?',
} as const

export type Step = keyof typeof QUESTION | TapeSite
export const SITES = ['weight', ...TAPE_SITES] as const

type Measurements = Partial<Record<Reading['site'], { value: string; unit: Reading['unit'] }>>
type Attempt = { date: DayKey; ids: Record<Reading['site'], string> }
export type Draft = {
  step: Step
  profile: ProfileDraft
  goalPicked: boolean
  daysEdited: boolean
  measureNow: boolean
  measurements: Measurements
  attempt?: Attempt
}

export function stepsFor({ profile, measureNow }: Draft): Step[] {
  return [
    'welcome', 'goal', 'gender', ...(profile.gender === 'other' ? ['bodyModel' as const] : []),
    'birthday', 'height', 'weight', 'week', 'safety', 'tape', ...(measureNow ? TAPE_SITES : []),
  ]
}

export function isTapeSite(step: Step): step is TapeSite {
  return TAPE_SITES.some((site) => site === step)
}

function storedDraft(key: string) {
  const raw = localStorage.getItem(key) ?? sessionStorage.getItem(key)
  return raw ? JSON.parse(raw) as Omit<Partial<Draft>, 'step'> & { step?: Step | number } : null
}

export function readDraft(key: string, previousKey: string): Draft {
  const initial: Draft = {
    step: 'welcome', profile: { ...profileDraft(), cm: '170', feet: '5', inches: '7' },
    goalPicked: false, daysEdited: false, measureNow: false, measurements: {},
  }
  try {
    const saved = storedDraft(key) ?? storedDraft(previousKey)
    if (saved?.profile && saved.measurements) {
      const { step, attempt, profile, ...answers } = saved
      const next = { ...initial, ...answers, profile: { ...initial.profile, ...profile }, attempt }
      if (typeof step === 'number') {
        // Keep the old answers but ask them in the new order.
        next.goalPicked = true
        next.daysEdited = String(profile.likelyDays) !== '1,3,6'
        next.profile = { ...next.profile, cm: profile.cm || '170', feet: profile.feet || '5', inches: profile.inches || '7' }
      }
      if (typeof step === 'string' && stepsFor(next).includes(step)) next.step = step
      if (attempt && (!validDay(attempt.date) || !SITES.every((site) => typeof attempt.ids?.[site] === 'string'))) {
        next.attempt = undefined
      }
      return next
    }
  } catch {
    // Setup also works when storage is unavailable.
  }
  return initial
}

export function weightText({ measurements, profile }: Draft): string {
  const weight = measurements.weight
  if (!weight) return profile.weightUnit === 'lb' ? '160' : '72'
  const value = decimal(weight.value)
  if ((weight.unit === 'lb' || weight.unit === 'kg') && weight.unit !== profile.weightUnit && positive(value)) {
    return tidy(convertWeight(value, weight.unit, profile.weightUnit))
  }
  return weight.value
}

export function heightUnits(profile: ProfileDraft, lengthUnit: LengthUnit): Partial<ProfileDraft> {
  const height = heightInCm(profile.lengthUnit, profile.cm, profile.feet, profile.inches)
  const units = { lengthUnit, weightUnit: lengthUnit === 'in' ? 'lb' : 'kg' } as const
  if (lengthUnit === 'cm') return { ...units, cm: positive(height) ? String(Math.round(height)) : '170' }
  const inches = positive(height) ? wholeHeightInches(height) : 67
  return { ...units, feet: String(Math.floor(inches / 12)), inches: String(inches % 12) }
}

export function stepError({ profile, goalPicked }: Draft, step: Step): string {
  switch (step) {
    case 'goal': return goalPicked ? '' : 'Choose a goal.'
    case 'gender': return profile.gender ? '' : 'Choose an answer.'
    case 'bodyModel': return profile.bodyModel ? '' : 'Choose a 3D body.'
    case 'birthday': {
      const age = ageOn(profile.birthday, dayKey())
      return age >= 1 && age <= 120 ? '' : 'Enter your birthday.'
    }
    case 'height': return personalError(profile)
    case 'week': return scheduleError(profile)
    case 'safety': return profile.safetyFlag === null ? 'Choose an answer.' : ''
    default: return ''
  }
}

export function readingsFor({ measurements, measureNow }: Draft, date: DayKey): Reading[] {
  return SITES.flatMap((site) => {
    const field = measurements[site]
    if (!field || (isTapeSite(site) && !measureNow)) return []
    const value = decimal(field.value)
    return positive(value) ? [{ site, date, unit: field.unit, value }] : []
  })
}
