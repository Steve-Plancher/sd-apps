import ringData from '@/body/data/rings.json'
import { STARTER } from '@/body/data/starter'
import { fatStrength, highlightFor } from '@/body/lib/home'
import { modelHeightScale, offsetField, shapeOffsets, tapeForShape, type ModelRings } from '@/body/lib/shape'
import { check } from './check'

const lit = highlightFor(STARTER.items)
check('starter lights its main movers', Object.keys(lit).filter((m) => lit[m as keyof typeof lit] === 1).sort(),
  ['chest', 'glutes', 'hamstrings', 'lats', 'quads', 'upper_back'])
check('helpers are dimmer', lit.triceps, 0.4)
check('unknown exercises are ignored', highlightFor([{ exerciseId: 'gone', sets: 1, reps: 8 }]), {})
check('legacy unknown IDs that match object properties are ignored', (() => {
  try { return highlightFor([{ exerciseId: 'constructor', sets: 1, reps: 8 }]) } catch { return null }
})(), {})
check('fat layer starts at 8% and caps at 45%', [fatStrength(3), fatStrength(8), fatStrength(45), fatStrength(90)], [0, 0, 1, 1])

for (const sex of ['male', 'female'] as const) {
  const model = (ringData as Record<string, ModelRings>)[sex]
  const own = Object.fromEntries(Object.entries(model.sites).map(([s, r]) => [s, r.cm]))
  const same = shapeOffsets(own, model.height * 100, model)
  check(`${sex}: the model's own tape changes nothing`, Object.values(same).every((v) => Math.abs(v!) < 1e-9))
  const bigger = shapeOffsets({ waist: model.sites.waist.cm + 12 }, model.height * 100, model)
  const field = offsetField(model, bigger)
  const y = model.sites.waist.y
  check(`${sex}: a bigger waist moves the waist`, field(0, y) > 0.015)
  check(`${sex}: and not the head or feet`, [field(0, model.height * 0.95), field(0.1, 0.02)], [0, 0])
  check(`${sex}: typing errors can't explode the body`, shapeOffsets({ waist: 9999 }, 170, model).waist, 0.055)
  check(`${sex}: no height, no change`, shapeOffsets({ waist: 80 }, 0, model), {})
  check(`${sex}: a non-finite tape or negative height cannot deform the model`, [
    shapeOffsets({ waist: Infinity }, 170, model), shapeOffsets({ waist: 80 }, -170, model),
  ], [{}, {}])
  check(`${sex}: height changes are capped`, [modelHeightScale(100, model), modelHeightScale(250, model)], [0.9, 1.1])
}

check('Only weight recorded since a tape measurement gently adjusts the likeness', tapeForShape([
  { site: 'weight', value: 80, unit: 'kg', date: '2026-12-01' },
  { site: 'waist', value: 100, unit: 'cm', date: '2026-12-01' },
  { site: 'weight', value: 200, unit: 'lb', date: '2026-12-18' },
  { site: 'chest', value: 100, unit: 'cm', date: '2026-12-18' },
]), { chest: 100, waist: 100 * 1.025 })
