import { latest, readingIn } from '@/body/lib/measure'
import { TAPE_SITES, type Reading, type TapeSite } from '@/body/types'

export type Ring = { y: number; cm: number; points: number[][] }
export type ModelRings = { height: number; sites: Record<TapeSite, Ring> }
/** How far the surface moves out (+) or in (-) at each tape site, in model metres. */
export type Offsets = Partial<Record<TapeSite, number>>

const MIN = -0.02
const MAX = 0.055
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

export function modelHeightScale(heightCm: number | undefined, model: ModelRings): number {
  return heightCm && heightCm > 0 && Number.isFinite(heightCm) ? clamp(heightCm / (model.height * 100), 0.9, 1.1) : 1
}

export function tapeForShape(readings: readonly Reading[]): Partial<Record<TapeSite, number>> {
  const weight = latest(readings, 'weight')
  const weights = readings.filter(({ site }) => site === 'weight')
  const currentKg = weight && readingIn(weight, 'kg')
  const tape: Partial<Record<TapeSite, number>> = {}
  for (const site of TAPE_SITES) {
    const entry = latest(readings, site)
    if (!entry) continue
    const cm = readingIn(entry, 'cm')
    if (cm === null) continue
    const baseline = weight && weight.date > entry.date ? latest(weights.filter(({ date }) => date <= entry.date), 'weight') : undefined
    const priorKg = baseline && readingIn(baseline, 'kg')
    const change = priorKg && currentKg ? clamp(Math.sqrt(currentKg / priorKg), 0.975, 1.025) : 1
    tape[site] = cm * change
  }
  return tape
}

/** Compare a person's tape with the model's, scaled to the same height. A likeness, so changes are capped. */
export function shapeOffsets(tapeCm: Partial<Record<TapeSite, number>>, heightCm: number | undefined, model: ModelRings): Offsets {
  if (!heightCm || !Number.isFinite(heightCm) || heightCm <= 0) return {}
  const scale = (model.height * 100) / heightCm
  const out: Offsets = {}
  for (const [site, ring] of Object.entries(model.sites) as [TapeSite, Ring][]) {
    const cm = tapeCm[site]
    if (cm && cm > 0 && Number.isFinite(cm)) out[site] = clamp((cm * scale - ring.cm) / (2 * Math.PI * 100), MIN, MAX)
  }
  return out
}

/** A smooth offset for any point of the body: along the trunk and legs, and separately along the arms. */
export function offsetField(model: ModelRings, offsets: Offsets): (x: number, y: number) => number {
  const at = (site: TapeSite) => offsets[site] ?? 0
  const y = (site: TapeSite) => model.sites[site].y
  const H = model.height
  const along = (stops: [number, number][]) => (v: number) => {
    if (v <= stops[0][0]) return stops[0][1]
    for (let i = 1; i < stops.length; i++) {
      const [y1, d1] = stops[i]
      const [y0, d0] = stops[i - 1]
      if (v <= y1) return d0 + (d1 - d0) * smooth(y0, y1, v)
    }
    return stops[stops.length - 1][1]
  }
  const trunk = along([
    [H * 0.06, 0], [y('calf'), at('calf')], [H * 0.29, (at('calf') + at('thigh')) / 4], [y('thigh'), at('thigh')],
    [y('hips') + 0.01, at('hips')], [y('waist'), at('waist')], [y('chest'), at('chest')],
    [H * 0.81, at('chest') * 0.4], [y('neck'), at('neck')], [H * 0.9, 0],
  ])
  const arm = along([[y('wrist') - 0.05, 0], [y('wrist'), at('wrist')], [y('arm'), at('arm')], [H * 0.8, at('arm') * 0.5]])
  const inner = (site: TapeSite) => Math.min(...model.sites[site].points.map((p) => p[0]))
  const armEdge = inner('arm')
  const armY = y('arm')
  const slope = (armEdge - inner('wrist')) / (armY - y('wrist'))
  return (px, py) => {
    const edge = armEdge + slope * (py - armY)
    const isArm = smooth(edge - 0.02, edge + 0.005, Math.abs(px)) * smooth(H * 0.4, H * 0.43, py) * (1 - smooth(H * 0.78, H * 0.83, py))
    return trunk(py) * (1 - isArm) + arm(py) * isArm
  }
}
