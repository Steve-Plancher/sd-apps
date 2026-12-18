import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react'
import { SITE_LABELS } from '@/body/lib/measure'
import type { Profile, TapeSite } from '@/body/types'

type Placement = { site: TapeSite; model: Profile['bodyModel'] }
type StageProps = {
  model: Placement['model']
  label: string
  state: {
    highlight: Record<string, never>
    fat: null
    lean: false
    offsets: Record<string, never>
    rings: { site: TapeSite; trend: 'same' }[]
  }
  onPick: () => void
  onFail: () => void
}

// The shared Home renderer is included with the 3D assets. Photos and steps also work on their own.
const stagePath = '/src/body/components/home/body-stage.tsx'
const loadStage = import.meta.glob<{ default: ComponentType<StageProps> }>('/src/body/components/home/body-stage.tsx')[stagePath]
const ignorePick = () => {}

export function TapePlacement({ site, model }: Placement) {
  const [Stage, setStage] = useState<ComponentType<StageProps> | null>(null)
  const [failed, setFailed] = useState(false)
  const fail = useCallback(() => setFailed(true), [])
  const state = useMemo<StageProps['state']>(() => ({
    highlight: {}, fat: null, lean: false, offsets: {}, rings: [{ site, trend: 'same' }],
  }), [site])

  useEffect(() => {
    let mounted = true
    void loadStage?.().then(({ default: component }) => {
      if (mounted) setStage(() => component)
    }, () => {})
    return () => { mounted = false }
  }, [])

  if (!Stage || failed) return null

  return (
    <div className="relative mt-4 h-64 overflow-hidden rounded-xl bg-holo-back">
      <Stage model={model} label={`3D tape placement for ${SITE_LABELS[site].toLowerCase()}`}
        state={state} onPick={ignorePick} onFail={fail} />
    </div>
  )
}
