import { Suspense, useCallback, useLayoutEffect, useMemo, useSyncExternalStore, type CSSProperties } from 'react'
import type { StageHandle } from '@/body/components/home/body-stage'
import { LazyStage } from '@/body/components/home/lazy-stage'
import type { Focus, Look, SceneState } from '@/body/components/home/scene'
import ringData from '@/body/data/rings.json'
import { modelHeightScale, shapeOffsets, tapeForShape, type Offsets } from '@/body/lib/shape'
import { StageDim } from '@/components/layout/stage-shell'
import { BOXES, useCurrentRoom, useWide, type Box, type Room } from '@/lib/room'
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

const isLight = () => document.documentElement.dataset.theme === 'light'
const subscribeLight = (listener: () => void) => {
  const watch = new MutationObserver(listener)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => watch.disconnect()
}
const useLight = () => useSyncExternalStore(subscribeLight, isLight)

/** In light, the dark window the body stands in, ending just above each kind of title, and where it fits in there. */
const under = (height: string) => ({ top: 'calc(env(safe-area-inset-top) + 4.1rem)', left: '0.75rem', right: '0.75rem', height })
const WINDOW: Record<Room | 'wide', { place: CSSProperties; fit: Partial<Box> }> = {
  home: { place: under('calc(55dvh - 4.1rem)'), fit: { top: 0.1, bottom: 0.535 } },
  tall: { place: under('calc(39dvh - 0.1rem)'), fit: { top: 0.1, bottom: 0.445 } },
  window: { place: under('calc(26dvh - 0.1rem)'), fit: { top: 0.1, bottom: 0.32 } },
  workout: { place: under('clamp(0.25rem, calc(100dvh - 45.75rem), 21.5dvh)'), fit: { top: 0.1, bottom: 0.205 } },
  behind: { place: {}, fit: {} },
  wide: { place: { top: '5rem', left: '1rem', width: 'calc(45% - 1rem)', height: 'calc(100dvh - 6rem)' }, fit: { left: 0.02, right: 0.45, top: 0.11, bottom: 0.95 } },
}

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

  const light = useLight()
  const { focus = 'body', side } = current
  const look = useMemo<Look>(() => ({ focus, side, box: light ? { ...BOXES[wide ? 'wide' : space], ...WINDOW[wide ? 'wide' : space].fit } : BOXES[wide ? 'wide' : space] }), [focus, side, space, wide, light])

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
      {!light && <div className="stage-glow pointer-events-none absolute inset-0" />}
      {light && (space === 'behind' && !wide ? <div className="pointer-events-none absolute inset-0 bg-surface-0" />
        : <div aria-hidden="true" className="pointer-events-none absolute rounded-[30px] shadow-[0_0_0_200vmax_var(--surface-0)] transition-[height] duration-300 motion-reduce:transition-none" style={WINDOW[wide ? 'wide' : space].place} />)}
      <StageDim solid={light} />
    </div>
  )
}

export const ALL_RINGS = TAPE_SITES.map((site) => ({ site, trend: 'same' as const }))
