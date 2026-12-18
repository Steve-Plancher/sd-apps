import { convertLength, convertWeight, toCm, toKg } from '@/body/lib/units'
import { dayKey } from '@/body/lib/week'
import { TAPE_SITES, type Profile, type Reading, type TapeSite } from '@/body/types'
import type { DayKey } from '@/lib/dates'

type Site = Reading['site']
type Unit = Reading['unit']

export const SITE_LABELS: Record<Site, string> = {
  weight: 'Weight', neck: 'Neck', chest: 'Chest', waist: 'Waist', hips: 'Hips',
  arm: 'Upper arm', wrist: 'Wrist', thigh: 'Thigh', calf: 'Calf',
}

export function latest<T extends Reading>(readings: readonly T[], site: Site): T | undefined {
  let result: T | undefined
  for (const entry of readings) {
    if (entry.site === site && (!result || entry.date >= result.date)) result = entry
  }
  return result
}

export function first<T extends Reading>(readings: readonly T[], site: Site): T | undefined {
  let result: T | undefined
  for (const entry of readings) {
    if (entry.site === site && (!result || entry.date <= result.date)) result = entry
  }
  return result
}

export function readingIn(entry: Reading, unit: Unit): number | null {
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
  const days = new Map<DayKey, Reading>()
  for (const entry of readings) {
    if (entry.site === site) days.set(entry.date, entry)
  }
  return [...days.keys()].sort().flatMap((date) => {
    const entry = days.get(date)!
    const value = readingIn(entry, unit)
    return value === null || !Number.isFinite(value) ? [] : [{ date, value }]
  })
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
  const completed = profile.completedAt
  const setupDay = completed.length === 10 ? completed : dayKey(new Date(completed))
  const month = today.slice(0, 7)
  if (setupDay.slice(0, 7) >= month) return false
  const measured = new Set(
    readings.filter((entry) => entry.date.startsWith(month) && entry.date <= today).map((entry) => entry.site),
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
