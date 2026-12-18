import { Suspense, useCallback, useMemo, useState } from 'react'
import { LazyStage } from '@/body/components/home/lazy-stage'
import type { SceneState } from '@/body/components/home/scene'
import ringData from '@/body/data/rings.json'
import { SITE_LABELS } from '@/body/lib/measure'
import { modelHeightScale, shapeOffsets, tapeForShape } from '@/body/lib/shape'
import { useProfile, useRecords } from '@/body/store'
import type { Profile, TapeSite } from '@/body/types'

const ignorePick = () => {}

export function TapePlacement({ site, model }: { site: TapeSite; model: Profile['bodyModel'] }) {
  const profile = useProfile()
  const readings = useRecords('reading')
  const [failed, setFailed] = useState(false)
  const fail = useCallback(() => setFailed(true), [])
  const height = profile?.heightCm
  const state = useMemo<SceneState>(() => ({
    highlight: {}, fat: null, lean: false, rings: [{ site, trend: 'same' }],
    offsets: height ? shapeOffsets(tapeForShape(readings), height, ringData[model]) : {},
    heightScale: modelHeightScale(height, ringData[model]),
  }), [site, model, height, readings])

  if (failed) return null
  return (
    <Suspense fallback={null}>
      <div className="relative mt-4 h-64 overflow-hidden rounded-xl bg-holo-back">
        <LazyStage key={model} model={model} label={`3D tape placement for ${SITE_LABELS[site].toLowerCase()}`}
          state={state} onPick={ignorePick} onFail={fail} />
      </div>
    </Suspense>
  )
}
