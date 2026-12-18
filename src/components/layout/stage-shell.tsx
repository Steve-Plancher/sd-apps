import { Settings, type LucideIcon } from 'lucide-react'
import { LayoutGroup, useMotionValue, useReducedMotion, useScroll, useTransform } from 'motion/react'
import * as m from 'motion/react-m'
import type { ReactNode } from 'react'
import { useCurrentRoom, useRoom, useWide, type Room } from '@/lib/room'
import { cn } from '@/lib/utils'

export type ShellTab = { tab: string; label: string; href: string; icon: LucideIcon }

type Props = {
  tabs: ShellTab[]; active: string; settingsHref: string; onSwitch: () => void; children: ReactNode
  stage: ReactNode; logo: ReactNode
  /** What tapping the logo does, read out by screen readers. */
  switchLabel: string
}

/** The app's frame for both sides: a stage fills the screen, and everything else floats over it. */
export function StageShell({ tabs, active, settingsHref, onSwitch, children, stage, logo, switchLabel }: Props) {
  return (
    <div className="relative min-h-dvh overflow-x-clip">
      {stage}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)]">
        <div className="stage-veil absolute inset-0 -bottom-6" aria-hidden="true" />
        <div className="relative flex h-16 items-center gap-3 px-4 split:px-6">
          <button type="button" onClick={onSwitch} aria-label={switchLabel} title={switchLabel}
            className="pointer-events-auto mr-auto -ml-2 flex h-11 cursor-pointer items-center rounded-xl px-2 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            {logo}
          </button>
          {tabs.length > 0 && <nav aria-label="Sections" className="glass pointer-events-auto hidden rounded-full p-1 split:flex">
            <LayoutGroup id="top">
              {tabs.map(({ tab, label, href }) => (
                <a key={tab} href={href} aria-current={active === tab ? 'page' : undefined}
                  className={cn('relative flex h-10 items-center rounded-full px-3 text-[14px] font-semibold focus-visible:outline-2 focus-visible:outline-accent lg:px-4',
                    active === tab ? 'text-accent-ink' : 'text-ink-secondary hover:text-ink')}>
                  {active === tab && <Marker />}
                  <span className="relative">{label}</span>
                </a>
              ))}
            </LayoutGroup>
          </nav>}
          <a href={settingsHref} aria-label="Settings" aria-current={active === 'settings' ? 'page' : undefined}
            className={cn('glass pointer-events-auto flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-accent',
              active === 'settings' ? 'text-accent' : 'text-ink-secondary hover:text-ink')}>
            <Settings size={20} aria-hidden="true" />
          </a>
        </div>
      </header>

      <main className="over-stage relative z-10 px-3 pt-[calc(env(safe-area-inset-top)+4.5rem)] pb-[calc(env(safe-area-inset-bottom)+7rem)] split:ml-[46%] split:max-w-2xl split:pr-6 split:pl-2 split:pt-[calc(env(safe-area-inset-top)+5.5rem)] split:pb-10">
        {children}
      </main>

      {tabs.length > 0 && <nav aria-label="Sections" className="glass-thick fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-40 rounded-[28px] p-1.5 split:hidden">
        <LayoutGroup id="dock">
          <div className="flex h-[54px]">
            {tabs.map(({ tab, label, href, icon: Icon }) => (
              <a key={tab} href={href} aria-current={active === tab ? 'page' : undefined}
                className={cn('relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-accent',
                  active === tab ? 'text-accent-ink' : 'text-ink-secondary')}>
                {active === tab && <Marker />}
                <Icon size={22} strokeWidth={active === tab ? 2.2 : 1.8} aria-hidden="true" className="relative" />
                <span className="relative">{label}</span>
              </a>
            ))}
          </div>
        </LayoutGroup>
      </nav>}
    </div>
  )
}

/** One orange shape that slides to the open tab. */
function Marker() {
  return <m.span layoutId="tab" aria-hidden="true" className="absolute inset-0 bg-accent" style={{ borderRadius: 22 }}
    transition={{ type: 'spring', stiffness: 480, damping: 38 }} />
}

/** A screen's name. `window` leaves the top of a phone's screen to the body first; 'tall' leaves half of it. */
const GAPS = { window: 'pt-[26dvh]', tall: 'pt-[39dvh]', workout: 'pt-[clamp(0.5rem,calc(100dvh-45.5rem),22dvh)]' }
export function PageTitle({ title, subtitle, action, window }: { title: string; subtitle?: string; action?: ReactNode; window?: Exclude<Room, 'behind' | 'home'> }) {
  useRoom(window ?? 'behind')
  return (
    <div className={cn('mb-4 flex items-end justify-between gap-3 px-1', window && GAPS[window], 'split:pt-0')} data-gap={window ? '' : undefined}>
      <div className="min-w-0">
        <h1 className={cn('stage-text font-semibold tracking-[-0.035em] text-ink', window === 'workout' ? 'text-[20px]' : 'text-[36px]', 'leading-[1.08] split:text-[42px] split:leading-[1.08]')}>{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] text-ink-secondary">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mt-7 mb-2 flex items-baseline justify-between px-2">
      <h2 className="text-[17px] font-semibold tracking-tight text-ink">{children}</h2>
      {action}
    </div>
  )
}

/** On a phone the panels slide up over the stage, so it steps back as they do. Put it last in a stage.
 *  `solid` is for a dark window on a light page: dark words must never cross it. */
export function StageDim({ solid = false }: { solid?: boolean }) {
  const { scrollY } = useScroll()
  const scrolled = useTransform(scrollY, solid ? [10, 170] : [40, 420], [0, solid ? 1 : 0.72])
  const rest = useMotionValue(0)
  const still = useReducedMotion()
  const behind = useCurrentRoom() === 'behind'
  if (useWide()) return null
  return (
    <>
      <m.div className="pointer-events-none absolute inset-0 bg-surface-0" style={{ opacity: still ? rest : scrolled }} />
      <div className={cn('pointer-events-none absolute inset-0 bg-surface-0 transition-opacity duration-300 motion-reduce:transition-none', behind ? 'opacity-80' : 'opacity-0')} />
    </>
  )
}
