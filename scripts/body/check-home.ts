import ringData from '@/body/data/rings.json'
import { STARTER } from '@/body/data/starter'
import { fatStrength, highlightFor } from '@/body/lib/home'
import { offsetField, shapeOffsets, type ModelRings } from '@/body/lib/shape'
import { check } from './check'

const lit = highlightFor(STARTER.items)
check('starter lights its main movers', Object.keys(lit).filter((m) => lit[m as keyof typeof lit] === 1).sort(),
  ['chest', 'glutes', 'hamstrings', 'lats', 'quads', 'upper_back'])
check('helpers are dimmer', lit.triceps, 0.4)
check('unknown exercises are ignored', highlightFor([{ exerciseId: 'gone', sets: 1, reps: 8 }]), {})
check('fat layer stays within 0-1', [fatStrength(3), fatStrength(90)], [0.08, 1])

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
}
