import { ageOn, dayKey } from '@/body/lib/week'
import { latest, positive, readingIn } from '@/body/lib/measure'
import { convertLength } from '@/body/lib/units'
import type { Profile, Reading, WeightUnit } from '@/body/types'
import type { DayKey } from '@/lib/dates'

type Estimate = {
  fatPercent: number
  low: number
  high: number
  leanMass: number
  weight: number
  unit: WeightUnit
  asOf: DayKey
}

export function estimateBody(readings: readonly Reading[], profile: Profile, today = dayKey()): Estimate | null {
  if (!(ageOn(profile.birthday, today) >= 18) || !positive(profile.heightCm)) return null
  const female = profile.bodyModel === 'female'
  if (!female && profile.bodyModel !== 'male') return null

  const throughToday = readings.filter(({ date }) => date <= today)
  const neck = latest(throughToday, 'neck')
  const waist = latest(throughToday, 'waist')
  const hips = female ? latest(throughToday, 'hips') : undefined
  const scale = latest(throughToday, 'weight')
  if (!neck || !waist || !scale || (female && !hips)) return null

  const neckIn = readingIn(neck, 'in')
  const waistIn = readingIn(waist, 'in')
  const hipsIn = hips ? readingIn(hips, 'in') : 0
  const unit = profile.weightUnit
  const weight = readingIn(scale, unit)
  if (neckIn === null || waistIn === null || hipsIn === null || weight === null
    || !positive(neckIn) || !positive(waistIn) || (female && !positive(hipsIn)) || !positive(weight)) return null

  const girth = waistIn + hipsIn - neckIn
  if (!positive(girth)) return null
  const height = convertLength(profile.heightCm, 'cm', 'in')
  const fatPercent = female
    ? 163.205 * Math.log10(girth) - 97.684 * Math.log10(height) - 78.387
    : 86.010 * Math.log10(girth) - 70.041 * Math.log10(height) + 36.76
  if (!Number.isFinite(fatPercent) || fatPercent < 3 || fatPercent > 60) return null

  return {
    fatPercent,
    low: Math.max(0, fatPercent - 4),
    high: fatPercent + 4,
    leanMass: weight * (1 - fatPercent / 100),
    weight,
    unit,
    asOf: [neck, waist, scale, hips].reduce((date, entry) => entry && entry.date > date ? entry.date : date, scale.date),
  }
}
