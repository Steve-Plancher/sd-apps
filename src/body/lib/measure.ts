import { convertLength, convertWeight, toCm, toKg } from '@/body/lib/units'
import { ageOn, dayKey } from '@/body/lib/week'
import { TAPE_SITES, type Profile, type Reading, type TapeSite } from '@/body/types'
import { fromKey, type DayKey } from '@/lib/dates'

type Site = Reading['site']
type Unit = Reading['unit']
type Dated = { date: DayKey; updatedAt?: string }

export const SITE_LABELS: Record<Site, string> = {
  weight: 'Weight', neck: 'Neck', chest: 'Chest', waist: 'Waist', hips: 'Hips',
  arm: 'Upper arm', wrist: 'Wrist', thigh: 'Thigh', calf: 'Calf',
}

export function latest<T extends Reading>(readings: readonly T[], site: Site): T | undefined {
  return edgeReading(readings, site, 1)
}

export function first<T extends Reading>(readings: readonly T[], site: Site): T | undefined {
  return edgeReading(readings, site, -1)
}

function editOrder(a: Dated, b: Dated): number {
  return (a.updatedAt ?? '').localeCompare(b.updatedAt ?? '')
}

function edgeReading<T extends Reading>(readings: readonly T[], site: Site, direction: 1 | -1): T | undefined {
  let result: T | undefined
  for (const entry of readings as readonly (T & Dated)[]) {
    if (entry.site !== site || readingIn(entry, entry.unit) === null || !validDay(entry.date)) continue
    if (!result || direction * entry.date.localeCompare(result.date) > 0
      || (entry.date === result.date && editOrder(entry, result) >= 0)) result = entry
  }
  return result
}

const dates = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
export const validDay = (day: DayKey) => /^\d{4}-\d{2}-\d{2}$/.test(day) && dayKey(fromKey(day)) === day
export const dateLabel = (day: DayKey) => validDay(day) ? dates.format(fromKey(day)) : 'Date missing'

export function msUntilNextDay(now: Date): number {
  const midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  return midnight.getTime() - now.getTime()
}

export function newestFirst<T extends Dated>(entries: readonly T[]): T[] {
  return [...entries].reverse().sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || editOrder(b, a))
}

export function readingIn(entry: Reading, unit: Unit): number | null {
  if (!positive(entry.value)) return null
  if (entry.site === 'weight') {
    if ((entry.unit === 'lb' || entry.unit === 'kg') && (unit === 'lb' || unit === 'kg')) {
      return convertWeight(entry.value, entry.unit, unit)
    }
  } else if ((entry.unit === 'in' || entry.unit === 'cm') && (unit === 'in' || unit === 'cm')) {
    return convertLength(entry.value, entry.unit, unit)
  }
  return null
}

export function series(readings: readonly Reading[], site: Site, unit: Unit): { date: DayKey; value: number }[] {
  const days = new Map<DayKey, number>()
  for (const entry of newestFirst(readings)) {
    if (entry.site !== site || days.has(entry.date) || !validDay(entry.date)) continue
    const value = readingIn(entry, unit)
    if (value !== null && Number.isFinite(value)) days.set(entry.date, value)
  }
  return [...days].reverse().map(([date, value]) => ({ date, value }))
}

export function changeSince(readings: readonly Reading[], site: Site, unit: Unit): number | null {
  const start = first(readings, site)
  const end = latest(readings, site)
  if (!start || !end || start.date === end.date) return null
  const from = readingIn(start, unit)
  const to = readingIn(end, unit)
  return from === null || to === null || !Number.isFinite(to - from) ? null : to - from
}

export function tapeDue(readings: readonly Reading[], profile: Pick<Profile, 'completedAt'> | null, today: DayKey): boolean {
  if (!profile) return false
  const completed = profile.completedAt ?? ''
  const setupDay = completed.length === 10 ? completed : dayKey(new Date(completed))
  const month = today.slice(0, 7)
  if (validDay(setupDay) && setupDay.slice(0, 7) >= month) return false
  const measured = new Set(
    readings.filter((entry) => validDay(entry.date) && entry.date.startsWith(month) && entry.date <= today
      && readingIn(entry, 'cm') !== null).map((entry) => entry.site),
  )
  return TAPE_SITES.some((site) => !measured.has(site))
}

const CM_RANGES: Record<TapeSite, [number, number]> = {
  neck: [20, 65], chest: [45, 180], waist: [40, 200], hips: [45, 200],
  arm: [12, 75], wrist: [9, 32], thigh: [24, 115], calf: [18, 80],
}

export function plausible(site: Site, value: number, unit: Unit): string | null {
  const [min, max] = site === 'weight' ? [25, 350] : CM_RANGES[site]
  const normalized = unit === 'lb' || unit === 'kg' ? toKg(value, unit) : toCm(value, unit)
  if (normalized > max) {
    const other = unit === 'in' ? 'cm' : unit === 'kg' ? 'lb' : null
    return other ? `That looks high. Is it in ${other}?` : 'That looks high. Could you double-check the reading?'
  }
  if (normalized < min) {
    const other = unit === 'cm' ? 'in' : unit === 'lb' ? 'kg' : null
    return other ? `That looks low. Is it in ${other}?` : 'That looks low. Could you double-check the reading?'
  }
  return null
}

export function decimal(text: string): number {
  const value = text.trim().replace(',', '.')
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN
}

export const positive = (value: number) => Number.isFinite(value) && value > 0

const MIN_HEIGHT_CM = 90
const MAX_HEIGHT_CM = 250

export function wholeHeightInches(cm: number): number {
  const inches = Math.round(convertLength(cm, 'cm', 'in'))
  if (cm < MIN_HEIGHT_CM || cm > MAX_HEIGHT_CM) return inches
  return Math.max(Math.ceil(convertLength(MIN_HEIGHT_CM, 'cm', 'in')), Math.min(Math.floor(convertLength(MAX_HEIGHT_CM, 'cm', 'in')), inches))
}

export function heightInCm(unit: 'in' | 'cm', cm: string, feet: string, inches: string): number {
  if (unit === 'cm') return decimal(cm)
  const ft = decimal(feet)
  const inch = decimal(inches)
  return Number.isInteger(ft) && inch >= 0 && inch < 12 ? toCm(ft * 12 + inch, 'in') : NaN
}

const snug = 'Keep the tape level and snug all the way around, without squeezing.'
const breathe = 'Read the tape after a normal breath out.'

export const HOW_TO: Record<TapeSite, (model: Profile['bodyModel']) => string[]> = {
  neck: () => ['Look straight ahead and wrap the tape just below your Adam’s apple.', snug, breathe],
  chest: () => ['Wrap the tape around the fullest part of your chest. Let your arms rest by your sides.', snug, breathe],
  waist: (model) => [
    model === 'female'
      ? 'Wrap the tape around the narrowest part of your waist.'
      : 'Wrap the tape around your waist at your belly button.',
    snug,
    breathe,
  ],
  hips: () => ['Stand with your feet together. Wrap the tape around the widest part of your buttocks.', snug, breathe],
  arm: () => ['Bend your elbow and flex. Wrap the tape around the biggest part of your upper arm.', snug, breathe],
  wrist: () => ['Relax your hand. Wrap the tape just past the wrist bone toward your hand.', snug, breathe],
  thigh: () => ['Stand with your weight even. Wrap the tape around the top of your thigh, just below your buttock.', snug, breathe],
  calf: () => ['Wrap the tape around the widest part of your calf with your foot flat.', snug, breathe],
}

type ProfileAnswer = Omit<Profile, 'completedAt'>
export type ProfileDraft = Omit<ProfileAnswer, 'heightCm' | 'bodyModel' | 'safetyFlag'> & {
  cm: string
  feet: string
  inches: string
  bodyModel: Profile['bodyModel'] | ''
  safetyFlag: boolean | null
}

export function profileDraft(profile?: Profile): ProfileDraft {
  const cm = profile?.heightCm ?? 0
  const height = positive(cm) ? wholeHeightInches(cm) : 0
  const gender = profile?.gender?.toLowerCase() ?? ''
  return {
    goal: profile?.goal ?? 'habit',
    goalNote: profile?.goalNote ?? '',
    weeklyTarget: profile?.weeklyTarget ?? 3,
    likelyDays: profile?.likelyDays ?? [1, 3, 6],
    likelyTime: profile?.likelyTime ?? '10:00',
    birthday: profile?.birthday ?? '',
    gender: gender === 'man' ? 'male' : gender === 'woman' ? 'female' : gender,
    bodyModel: profile?.bodyModel ?? '',
    cm: height ? String(cm) : '',
    feet: height ? String(Math.floor(height / 12)) : '',
    inches: height ? String(height % 12) : '',
    lengthUnit: profile?.lengthUnit ?? 'in',
    weightUnit: profile?.weightUnit ?? 'lb',
    safetyFlag: profile?.safetyFlag ?? null,
  }
}

export function scheduleError({ weeklyTarget, likelyDays, likelyTime }: ProfileDraft): string {
  if (!Number.isInteger(weeklyTarget) || weeklyTarget < 1 || weeklyTarget > 6) return 'Choose 1 to 6 visits per week.'
  if (!likelyDays?.length) return 'Choose at least one likely gym day.'
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(likelyTime)) return 'Choose a likely gym time.'
  return ''
}

export function personalError(draft: ProfileDraft, today = dayKey()): string {
  if (!draft.gender) return 'Choose your gender.'
  if (draft.bodyModel !== 'male' && draft.bodyModel !== 'female') return 'Choose a 3D body.'
  const age = ageOn(draft.birthday, today)
  if (!(age >= 1 && age <= 120)) return 'Enter your birthday.'
  const height = heightInCm(draft.lengthUnit, draft.cm, draft.feet, draft.inches)
  if (!(height >= MIN_HEIGHT_CM && height <= MAX_HEIGHT_CM)) return draft.lengthUnit === 'in' ? 'Choose your height in feet and inches.' : 'Enter your height in cm, such as 178.'
  return ''
}

export function profilePatch(draft: ProfileDraft, changes: Partial<ProfileDraft>, heightEdited = false): Partial<ProfileAnswer> {
  const { cm, feet, inches, bodyModel, goalNote, safetyFlag, ...fields } = changes
  const changedHeight = heightEdited || (changes.lengthUnit === undefined && (cm !== undefined || feet !== undefined || inches !== undefined))
  return {
    ...fields,
    ...(bodyModel ? { bodyModel } : {}),
    ...(goalNote !== undefined ? { goalNote: goalNote.trim() } : {}),
    ...(safetyFlag != null ? { safetyFlag } : {}),
    ...(changedHeight ? { heightCm: heightInCm(draft.lengthUnit, draft.cm, draft.feet, draft.inches) } : {}),
  }
}

export function profileAnswers(draft: ProfileDraft): ProfileAnswer {
  return {
    goal: draft.goal,
    goalNote: draft.goalNote.trim(),
    weeklyTarget: draft.weeklyTarget,
    likelyDays: draft.likelyDays,
    likelyTime: draft.likelyTime,
    birthday: draft.birthday,
    gender: draft.gender.trim(),
    bodyModel: draft.bodyModel as Profile['bodyModel'],
    heightCm: heightInCm(draft.lengthUnit, draft.cm, draft.feet, draft.inches),
    lengthUnit: draft.lengthUnit,
    weightUnit: draft.weightUnit,
    safetyFlag: draft.safetyFlag === true,
  }
}

