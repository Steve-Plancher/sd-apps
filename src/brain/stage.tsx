import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { RingsScene, type Pick, type Rings } from '@/brain/rings-scene'
import { EMPTY } from '@/brain/rings'
import { SdsbMark } from '@/components/brand/logo'
import { StageDim } from '@/components/layout/stage-shell'
import { BOXES, useCurrentRoom, useWide } from '@/lib/room'

/* ---------------------------------------------------------------------------
   Brain's stage: your habits as the growth rings of the logo. It is made once
   and stands behind every Brain screen. A screen says what the rings mean with
   useRings(); without it they are a young, empty tree.
--------------------------------------------------------------------------- */

export type RingsCue = Rings & {
  /** What the rings show, in words. */
  label: string
  onPick?: (pick: Pick) => void
}

const NONE: RingsCue = { ...EMPTY, label: 'Growth rings' }
let cue = NONE
let scene: RingsScene | null = null
const listeners = new Set<() => void>()
const changed = () => { for (const listener of listeners) listener() }
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Tell the rings what this screen is about. Pass a memoised cue. */
export function useRings(next: RingsCue) {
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

export const rings = {
  /** One piece flares, or a whole ring without `piece`. Rings count from the centre. */
  pulse: (ring: number, piece?: number) => scene?.pulse(ring, piece),
  /** Only for something earned: every habit done, a new longest streak. */
  sweep: () => scene?.sweep(),
}

export function RingsStage() {
  const current = useSyncExternalStore(subscribe, () => cue)
  const room = useCurrentRoom()
  const wide = useWide()
  const canvas = useRef<HTMLCanvasElement>(null)
  const latest = useRef(current)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  useEffect(() => {
    latest.current = current
    scene?.show(current)
  }, [current])
  const box = BOXES[wide ? 'wide' : room]
  useEffect(() => scene?.lookAt(box), [box])

  useEffect(() => {
    const el = canvas.current!
    let mine: RingsScene
    const fail = () => setState('failed')
    try {
      mine = new RingsScene(el, (pick) => latest.current.onPick?.(pick))
    } catch {
      fail()
      return
    }
    scene = mine
    mine.lookAt(BOXES[window.matchMedia('(min-width: 44rem)').matches ? 'wide' : room])
    mine.show(latest.current)
    mine.grow()
    setState('ready')
    el.addEventListener('webglcontextlost', fail)
    // Light and dark change places through an attribute or the phone's own setting.
    const recolor = () => mine.recolor()
    const watch = new MutationObserver(recolor)
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-workspace'] })
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    system.addEventListener('change', recolor)
    return () => {
      el.removeEventListener('webglcontextlost', fail)
      watch.disconnect()
      system.removeEventListener('change', recolor)
      if (scene === mine) scene = null
      mine.dispose()
    }
    // Made once. The room it starts in is corrected by the effect above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="stage fixed inset-x-0 top-0 z-0 h-lvh overflow-hidden bg-surface-0">
      {state === 'failed' ? (
        <div role="img" aria-label={current.label} className="absolute flex items-center justify-center"
          style={{ left: `${box.left * 100}%`, right: `${(1 - box.right) * 100}%`, top: `${box.top * 100}%`, height: `${(box.bottom - box.top) * 100}%` }}>
          <SdsbMark size={220} className="max-h-full opacity-60" />
        </div>
      ) : (
        <canvas ref={canvas} role="img" aria-label={current.label} data-ready={state === 'ready'} className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" />
      )}
      <div className="stage-glow pointer-events-none absolute inset-0" />
      <StageDim />
    </div>
  )
}
