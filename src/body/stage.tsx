import { useMotionValue, useReducedMotion, useScroll, useTransform } from 'motion/react'
import * as m from 'motion/react-m'
import { Suspense, useCallback, useLayoutEffect, useMemo, useSyncExternalStore } from 'react'
import type { StageHandle } from '@/body/components/home/body-stage'
import { LazyStage } from '@/body/components/home/lazy-stage'
import type { Focus, Look, SceneState } from '@/body/components/home/scene'
import ringData from '@/body/data/rings.json'
import { modelHeightScale, shapeOffsets, tapeForShape, type Offsets } from '@/body/lib/shape'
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

/** Phones only: how much of the screen the panels leave to the body. 'behind' is none, so it steps back into the dark. */
export type Room = 'home' | 'tall' | 'window' | 'workout' | 'behind'

const NONE: Cue = {}
let cue: Cue = NONE
let room: Room = 'behind'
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

/** Set by PageTitle, or by a screen that lays out its own gap. */
export function useRoom(next: Room) {
  useLayoutEffect(() => {
    if (room === next) return
    room = next
    changed()
  }, [next])
}

/** True when this device can't draw the 3D body and shows a picture instead. */
export function useStageFailed() {
  const model = useProfile()?.bodyModel === 'female' ? 'female' : 'male'
  return useSyncExternalStore(subscribe, () => failedModel) === model
}

export const stage = {
  pulse: (muscles: readonly Muscle[]) => scene?.pulse(muscles),
  sweep: (turn = false) => scene?.sweep(turn),
  face: (side: 'front' | 'back') => scene?.face(side),
}

const WIDE = '(min-width: 44rem)'
const wideQuery = () => window.matchMedia(WIDE)
const subscribeWide = (listener: () => void) => {
  const query = wideQuery()
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}
/** Wide screens put the body on the left and the panels on the right. */
export const useWide = () => useSyncExternalStore(subscribeWide, () => wideQuery().matches)

const BOXES = {
  wide: { left: 0.01, right: 0.46, top: 0.1, bottom: 0.96 },
  home: { left: 0, right: 1, top: 0.085, bottom: 0.565 },
  tall: { left: 0, right: 1, top: 0.085, bottom: 0.49 },
  window: { left: 0, right: 1, top: 0.085, bottom: 0.37 },
  workout: { left: 0, right: 1, top: 0.09, bottom: 0.28 },
  behind: { left: 0, right: 1, top: 0.085, bottom: 0.49 },
}
const ignore = () => {}

export function Stage() {
  const current = useSyncExternalStore(subscribe, () => cue)
  const space = useSyncExternalStore(subscribe, () => room)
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
      {!wide && <Dimmer />}
      {!wide && <div className={`pointer-events-none absolute inset-0 bg-surface-0 transition-opacity duration-300 motion-reduce:transition-none ${space === 'behind' ? 'opacity-80' : 'opacity-0'}`} />}
    </div>
  )
}

/** On a phone the panels slide up over the body, so it steps back into the dark as they do. */
function Dimmer() {
  const { scrollY } = useScroll()
  const opacity = useTransform(scrollY, [40, 420], [0, 0.72])
  const rest = useMotionValue(0)
  return <m.div className="pointer-events-none absolute inset-0 bg-surface-0" style={{ opacity: useReducedMotion() ? rest : opacity }} />
}

export const ALL_RINGS = TAPE_SITES.map((site) => ({ site, trend: 'same' as const }))
