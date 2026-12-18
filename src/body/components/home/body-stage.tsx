import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useRef, useState } from 'react'
import { BodyScene, type SceneState } from '@/body/components/home/scene'
import type { Muscle } from '@/body/types'

type Props = { model: 'male' | 'female'; state: SceneState; label: string; onPick: (m: Muscle) => void; onFail: () => void }

/** The 3D canvas. Its own chunk, because three.js is only needed here. */
export default function BodyStage({ model, state, label, onPick, onFail }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<BodyScene | null>(null)
  const latest = useRef({ state, onPick, onFail })
  const [ready, setReady] = useState(false)
  const still = useReducedMotion()

  useEffect(() => {
    latest.current = { state, onPick, onFail }
    scene.current?.update(state)
  }, [state, onPick, onFail])

  useEffect(() => {
    const el = canvas.current!
    let current: BodyScene | null = null
    let disposed = false
    const fail = () => { if (!disposed) latest.current.onFail() }
    el.addEventListener('webglcontextlost', fail)
    try {
      current = new BodyScene(el, model, (m) => latest.current.onPick(m))
      scene.current = current
      const loaded = current
      void loaded.load().then(() => {
        if (disposed) return
        loaded.update(latest.current.state)
        setReady(true)
      }).catch(fail)
    } catch {
      fail()
    }
    return () => {
      disposed = true
      el.removeEventListener('webglcontextlost', fail)
      scene.current = null
      current?.dispose()
    }
  }, [model])

  return (
    <>
      <m.canvas ref={canvas} role="img" aria-label={label} data-ready={ready}
        initial={{ opacity: 0 }} animate={{ opacity: ready ? 1 : 0 }} transition={{ duration: still ? 0 : 0.3, ease: [0.4, 0, 0.2, 1] }}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" />
      {ready && (
        <div className="absolute right-3 bottom-3 flex gap-1 rounded-xl bg-holo-back/70 p-1">
          {(['front', 'back'] as const).map((side) => (
            <button key={side} type="button" onClick={() => scene.current?.face(side)}
              className="h-11 rounded-lg px-3 text-[14px] font-semibold text-holo-text capitalize focus-visible:outline-2 focus-visible:outline-holo-glow">
              {side}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
