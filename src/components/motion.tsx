import { animate } from 'motion/mini'
import { animate as drive, domMax, LazyMotion, MotionConfig, useDragControls, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useLayoutEffect, useRef, type ComponentProps, type ReactNode } from 'react'

/* ---------------------------------------------------------------------------
   The app's motion, for both sides: short, small and only on change.
   With reduced motion nothing moves or fades, so each piece checks for it;
   Motion's own setting would still let fades play.
--------------------------------------------------------------------------- */

export function AppMotion({ children }: { children: ReactNode }) {
  useGiveOnPress()
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  )
}

/** The flip is the entrance when coming from Brain, so the page inside it holds still. */
const flipping = () => document.documentElement.dataset.flip !== undefined

/** The one spring for things that land: cards, sheets, dials. */
export const LAND = { type: 'spring', stiffness: 420, damping: 36 } as const

const enter = { transition: { duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }, animate: { opacity: 1, x: 0, y: 0 } } as const

/**
 * A page whose panels rise one after another. Each panel fades itself: fading a parent
 * would switch the glass off until the fade ended, and it would pop in.
 */
export function PageIn({ slide = 0, ...props }: ComponentProps<'div'> & { slide?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const still = useReducedMotion() || flipping()
  const first = useRef({ slide, still })
  useLayoutEffect(() => {
    if (first.current.still) return
    const { slide } = first.current
    const panels = blocks(ref.current!).slice(0, 8)
    for (const el of panels) el.style.opacity = '0'
    const runs = panels.map((el, i) => animate(el,
      { opacity: [0, 1], transform: [`translate(${slide}px, 14px)`, 'translate(0px, 0px)'] },
      { duration: 0.42, delay: i * 0.045, ease: [0.2, 0.8, 0.2, 1] }))
    const clear = () => { for (const el of panels) { el.style.removeProperty('opacity'); el.style.removeProperty('transform') } }
    let done = false
    void Promise.all(runs).then(() => { done = true; clear() })
    return () => { if (!done) { for (const run of runs) run.cancel(); clear() } }
  }, [])
  return <div ref={ref} data-page="" {...props} />
}

/** The page's panels, looking inside plain wrappers so that glass is always faded by itself. */
function blocks(root: Element): HTMLElement[] {
  return [...root.children].flatMap((child) =>
    !(child instanceof HTMLElement) || child instanceof HTMLDialogElement ? []
      : !child.matches('.glass') && child.querySelector('.glass') ? blocks(child) : [child])
}

export function PopIn(props: ComponentProps<typeof m.div>) {
  const still = useReducedMotion()
  return <m.div initial={still ? false : { opacity: 0, x: 0, y: 6 }} {...enter} {...props} />
}

/** A sheet rises while the page behind it dims. Drag its handle down to put it away. */
export function SheetIn({ onAway, children, ...props }: Omit<ComponentProps<typeof m.dialog>, 'children'> & { onAway: () => void; children: ReactNode }) {
  const still = useReducedMotion()
  const controls = useDragControls()
  return (
    <m.dialog
      initial={still ? false : { opacity: 0, y: 60, '--dim': 0 }}
      animate={{ opacity: 1, y: 0, '--dim': 0.62 }}
      transition={{ ...LAND, opacity: { duration: 0.16 }, '--dim': { duration: 0.2, ease: 'easeOut' } }}
      drag="y" dragListener={false} dragControls={controls} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.02, bottom: 0.9 }}
      onDragEnd={(_, { offset, velocity }) => { if (offset.y > 110 || velocity.y > 600) onAway() }}
      {...props}
    >
      <div aria-hidden="true" onPointerDown={(e) => controls.start(e)}
        className="sticky top-0 z-10 -mb-3 flex h-7 cursor-grab touch-none items-center justify-center active:cursor-grabbing">
        <span className="h-1 w-10 rounded-full bg-border-strong" />
      </div>
      {children}
    </m.dialog>
  )
}

/** A card that settles in the middle of the page while everything behind it dims. */
export function CardIn(props: ComponentProps<typeof m.dialog>) {
  const still = useReducedMotion()
  return (
    <m.dialog
      initial={still ? false : { opacity: 0, y: 18, scale: 0.96, '--dim': 0 }}
      animate={{ opacity: 1, y: 0, scale: 1, '--dim': 0.62 }}
      transition={{ ...LAND, opacity: { duration: 0.16 }, '--dim': { duration: 0.2, ease: 'easeOut' } }}
      {...props}
    />
  )
}

/** A number that rolls to its new value. It is written straight to the page, so nothing redraws on the way. */
export function Roll({ value, format = String }: { value: number; format?: (value: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(value)
  const still = useReducedMotion()
  useEffect(() => {
    const write = (v: number) => { shown.current = v; if (ref.current) ref.current.textContent = format(v) }
    if (still) return write(value)
    const run = drive(shown.current, value, { duration: 0.5, ease: [0.2, 0.8, 0.2, 1], onUpdate: write })
    return () => run.stop()
  }, [value, format, still])
  return <span ref={ref} className="tabular-nums">{format(value)}</span>
}

/** The open tab's icon lifts once. The tab bar belongs to both sides, so it is reached from outside. */
export function useTabPop(tab: string) {
  const still = useReducedMotion()
  useEffect(() => {
    if (still) return
    const icon = document.querySelector<SVGElement>('nav a[aria-current="page"] svg')
    if (!icon) return
    const pop = animate(icon, { scale: [0.82, 1] }, { duration: 0.26, ease: [0.3, 1.5, 0.5, 1] })
    let done = false
    void pop.then(() => {
      done = true
      icon.style.removeProperty('scale')
    })
    return () => { if (!done) pop.cancel() }
  }, [tab, still])
}

/** Everything tappable gives a little under the finger. One listener covers every button, old and new. */
function useGiveOnPress() {
  const still = useReducedMotion()
  useEffect(() => {
    if (still) return
    let pressed: HTMLElement | null = null
    const give = (scale: number) => animate(pressed!, { scale }, { duration: 0.14, ease: 'easeOut' })
    const press = (target: EventTarget | null) => {
      const el = target instanceof Element ? target.closest<HTMLElement>('button, a[class]') : null
      if (pressed || !el?.closest('main, nav, dialog') || el.matches(':disabled')) return
      pressed = el
      give(0.97)
    }
    const release = () => {
      if (!pressed) return
      const el = pressed
      void give(1).then(() => { if (pressed !== el) el.style.removeProperty('scale') })
      pressed = null
    }
    const controller = new AbortController()
    const { signal } = controller
    window.addEventListener('pointerdown', (e) => { if (e.isPrimary && e.button === 0) press(e.target) }, { signal })
    window.addEventListener('keydown', (e) => { if (e.key === ' ' && !e.repeat) press(e.target) }, { signal })
    for (const name of ['pointerup', 'pointercancel', 'keyup', 'blur'] as const) window.addEventListener(name, release, { signal })
    return () => { release(); controller.abort() }
  }, [still])
}
