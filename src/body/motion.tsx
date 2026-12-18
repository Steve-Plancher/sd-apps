import { animate } from 'motion/mini'
import { domAnimation, LazyMotion, MotionConfig, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, type ComponentProps, type ReactNode } from 'react'

/* ---------------------------------------------------------------------------
   Body's motion: short, small and only on change. Brain never loads this.
   With reduced motion nothing moves or fades, so each piece checks for it;
   Motion's own setting would still let fades play.
--------------------------------------------------------------------------- */

export function BodyMotion({ children }: { children: ReactNode }) {
  useGiveOnPress()
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  )
}

/** The flip is the entrance when coming from Brain, so the page inside it holds still. */
const flipping = () => document.documentElement.dataset.flip !== undefined

const enter = { transition: { duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }, animate: { opacity: 1, x: 0, y: 0 } } as const

/** A page or panel that rises into place, or slides in from `slide` pixels to the side. */
export function PageIn({ slide = 0, ...props }: ComponentProps<typeof m.div> & { slide?: number }) {
  const still = useReducedMotion() || flipping()
  return <m.div initial={still ? false : { opacity: 0, x: slide, y: 6 }} {...enter} {...props} />
}

export function SectionIn(props: ComponentProps<typeof m.section>) {
  const still = useReducedMotion() || flipping()
  return <m.section initial={still ? false : { opacity: 0, x: 0, y: 6 }} {...enter} {...props} />
}

/** A sheet rises 28 px while the page behind it dims. */
export function SheetIn(props: ComponentProps<typeof m.dialog>) {
  const still = useReducedMotion()
  return (
    <m.dialog
      initial={still ? false : { opacity: 0, y: 28, '--dim': 0 }}
      animate={{ opacity: 1, y: 0, '--dim': 0.5 }}
      transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1], '--dim': { duration: 0.2, ease: 'easeOut' } }}
      {...props}
    />
  )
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
