import { Suspense, useCallback, useLayoutEffect, useMemo, useSyncExternalStore } from 'react'
import type { StageHandle } from '@/body/components/home/body-stage'
import { LazyStage } from '@/body/components/home/lazy-stage'
import type { Focus, Look, SceneState } from '@/body/components/home/scene'
import ringData from '@/body/data/rings.json'
import { modelHeightScale, shapeOffsets, tapeForShape, type Offsets } from '@/body/lib/shape'
import { StageDim } from '@/components/layout/stage-shell'
import { BOXES, useCurrentRoom, useWide } from '@/lib/room'
import { useLocalDay, useProfile, useRecords } from '@/body/store'
import { TAPE_SITES, type Muscle } from '@/body/types'

/* ---------------------------------------------------------------------------
   One 3D body stands behind every Body screen. It is created once, so moving
   between tabs moves the camera and never reloads anything. A screen says what
   it wants with useCue(); without one, the body just stands there.
--------------------------------------------------------------------------- */

export type Cue = Partial<Pick<SceneState, 'highlight' | 'recent' | 'fat' | 'lean' | 'rings'>> & {
  focus?: Focus
  side?: 'front' | 'back'
  /** A shape other than today's, for looking back. */
  offsets?: Offsets
  label?: string
  onPick?: (muscle: Muscle) => void
}

const NONE: Cue = {}
let cue: Cue = NONE
let scene: StageHandle | null = null
let failedModel: 'male' | 'female' | null = null
const listeners = new Set<() => void>()
const changed = () => { for (const listener of listeners) listener() }
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Tell the body what this screen is about. Pass a memoised cue. */
export function useCue(next: Cue) {
  useLayoutEffect(() => {
    cue = next
    changed()
    return () => {
      if (cue !== next) return
      cue = NONE
      changed()
    }
  }, [next])
}

/** True when this device can't draw the 3D body and shows a picture instead. */
export function useStageFailed() {
  const model = useProfile()?.bodyModel === 'female' ? 'female' : 'male'
  return useSyncExternalStore(subscribe, () => failedModel) === model
}

export { useRoom } from '@/lib/room'

export const stage = {
  pulse: (muscles: readonly Muscle[]) => scene?.pulse(muscles),
  sweep: (turn = false) => scene?.sweep(turn),
  face: (side: 'front' | 'back') => scene?.face(side),
}

const ignore = () => {}

export function Stage() {
  const current = useSyncExternalStore(subscribe, () => cue)
  const space = useCurrentRoom()
  const broken = useStageFailed()
  const profile = useProfile()
  const readings = useRecords('reading')
  const today = useLocalDay()
  const wide = useWide()
  const model = profile?.bodyModel === 'female' ? 'female' : 'male'
  const height = profile?.heightCm

  const own = useMemo(() => shapeOffsets(tapeForShape(readings.filter(({ date }) => date <= today)), height, ringData[model]),
    [readings, today, height, model])
  const state = useMemo<SceneState>(() => ({
    highlight: current.highlight ?? {}, recent: current.recent, fat: current.fat ?? null, lean: current.lean ?? false,
    rings: current.rings ?? [], offsets: current.offsets ?? own, heightScale: modelHeightScale(height, ringData[model]),
  }), [current, own, height, model])

  const { focus = 'body', side } = current
  const look = useMemo<Look>(() => ({ focus, side, box: BOXES[wide ? 'wide' : space] }), [focus, side, space, wide])

  const fail = useCallback(() => { failedModel = model; changed() }, [model])
  const ready = useCallback((handle: StageHandle | null) => { scene = handle }, [])

  return (
    <div className="stage fixed inset-x-0 top-0 z-0 h-lvh overflow-hidden bg-surface-0" data-focus={focus}>
      {broken ? (
        <img src={`/body/model/${model}.webp`} alt="" className="absolute top-[8%] h-[50%] w-full object-contain split:h-[86%] split:w-[47%]" />
      ) : (
        <Suspense fallback={null}>
          <LazyStage key={model} model={model} state={state} look={look} label={current.label ?? '3D body'}
            onPick={current.onPick ?? ignore} onFail={fail} onReady={ready} />
        </Suspense>
      )}
      <div className="stage-glow pointer-events-none absolute inset-0" />
      <StageDim />
    </div>
  )
}

export const ALL_RINGS = TAPE_SITES.map((site) => ({ site, trend: 'same' as const }))
