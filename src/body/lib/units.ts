import type { LengthUnit, WeightUnit } from '@/body/types'

export const LB_PER_KG = 2.2046226218
export const CM_PER_IN = 2.54

export const toKg = (value: number, unit: WeightUnit) => (unit === 'kg' ? value : value / LB_PER_KG)
export const toCm = (value: number, unit: LengthUnit) => (unit === 'cm' ? value : value * CM_PER_IN)

export function convertWeight(value: number, from: WeightUnit, to: WeightUnit) {
  if (from === to) return value
  return to === 'kg' ? value / LB_PER_KG : value * LB_PER_KG
}
export function convertLength(value: number, from: LengthUnit, to: LengthUnit) {
  if (from === to) return value
  return to === 'cm' ? value * CM_PER_IN : value / CM_PER_IN
}

/** At most one decimal, and no trailing ".0". */
export const tidy = (value: number) => String(Math.round(value * 10) / 10)
