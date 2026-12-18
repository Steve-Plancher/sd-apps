import { Check, ChevronsRight } from 'lucide-react'
import { animate, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import * as m from 'motion/react-m'
import { createContext, use, useRef, type PointerEvent, type ReactNode } from 'react'
import { LAND } from '@/body/motion'

/** The form inside asks its card to fly off before it saves, and to come back if it couldn't. */
const Card = createContext<{ leave: () => Promise<void>; back: () => void } | null>(null)
export const useCard = () => use(Card)

/**
 * The card on top of the workout's stack. Swiping it right presses the form's own Done
 * button, so a swipe can never save what the button wouldn't.
 */
export function SwipeCard({ swipe, behind, children }: { swipe: boolean; behind: string[]; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const still = useReducedMotion()
  const x = useMotionValue(0)
  const rotate = useTransform(x, [0, 500], [0, 9])
  const pull = useTransform(x, [0, 130], [0, 1], { clamp: true })
  const nextScale = useTransform(pull, [0, 1], [0.955, 1])
  const nextY = useTransform(pull, [0, 1], [-11, 0])
  const badge = useTransform(pull, [0.15, 0.8], [0, 1])
  const badgeScale = useTransform(pull, [0.15, 1], [0.6, 1])
  const grip = useRef<{ id: number; x: number; y: number; held: boolean; last: number; at: number; speed: number } | null>(null)

  const back = () => { animate(x, 0, LAND) }
  const leave = async () => {
    if (still) return
    await animate(x, (ref.current?.offsetWidth ?? 400) * 1.25, { duration: 0.24, ease: [0.4, 0, 0.8, 0.6] })
  }

  const down = (e: PointerEvent) => {
    if (!swipe || !e.isPrimary || e.button !== 0) return
    grip.current = { id: e.pointerId, x: e.clientX, y: e.clientY, held: false, last: e.clientX, at: e.timeStamp, speed: 0 }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const g = grip.current
    if (!g || g.id !== e.pointerId) return
    const dx = e.clientX - g.x, dy = e.clientY - g.y
    if (!g.held) {
      if (Math.hypot(dx, dy) < 9) return
      if (Math.abs(dy) >= Math.abs(dx)) { grip.current = null; return }
      g.held = true
      g.x = e.clientX
      e.currentTarget.setPointerCapture(e.pointerId)
      window.getSelection()?.removeAllRanges()
    }
    const time = Math.max(1, e.timeStamp - g.at)
    g.speed = 0.6 * g.speed + 0.4 * ((e.clientX - g.last) / time)
    g.last = e.clientX
    g.at = e.timeStamp
    const by = e.clientX - g.x
    // Only right means something, so left just stretches.
    x.set(by > 0 ? by : by * 0.18)
  }
  const up = (e: PointerEvent) => {
    const g = grip.current
    grip.current = null
    if (!g?.held || g.id !== e.pointerId) return
    const form = ref.current?.querySelector('form')
    if (e.type === 'pointerup' && form && (x.get() > 120 || (x.get() > 40 && g.speed > 0.6))) {
      form.requestSubmit()
      // Something was missing: the form says what, and the card returns.
      if (!form.checkValidity() || form.dataset.invalid) back()
    } else back()
  }

  return (
    <div className="relative pt-4">
      {behind[1] && <div aria-hidden="true" className="absolute inset-x-0 top-0 h-24 scale-x-[0.9] rounded-[26px] bg-[rgb(48_33_27/0.5)]" />}
      {behind[0] && (
        <m.div aria-hidden="true" style={{ scale: nextScale, y: nextY }}
          className="absolute inset-x-0 top-4 bottom-0 rounded-[26px] bg-[rgb(38_26_21/0.92)] px-5 pt-5 text-[26px] leading-tight font-semibold tracking-tight text-ink-muted">
          {behind[0]}
        </m.div>
      )}
      {swipe && (
        <m.div aria-hidden="true" style={{ opacity: badge, scale: badgeScale }}
          className="absolute top-1/2 left-5 -mt-8 flex size-16 items-center justify-center rounded-full bg-accent text-accent-ink">
          <Check size={34} strokeWidth={3} />
        </m.div>
      )}
      <m.div ref={ref} style={{ x, rotate, transformOrigin: '50% 120%' }} initial={still ? false : { scale: 0.955, y: -11 }}
        animate={{ scale: 1, y: 0 }} transition={LAND} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        className={`relative rounded-[26px] p-4 split:p-6 ${behind.length ? 'glass-thick' : 'glass'} ${swipe ? 'touch-pan-y' : ''}`}>
        <Card value={{ leave, back }}>{children}</Card>
      </m.div>
    </div>
  )
}

export function SwipeHint() {
  return (
    <p className="mt-2 flex items-center justify-center gap-1 text-[14px] text-ink-muted" aria-hidden="true">
      or swipe the card right <ChevronsRight size={17} />
    </p>
  )
}
