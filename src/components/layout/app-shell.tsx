import { Settings, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type ShellTab = { tab: string; label: string; href: string; icon: LucideIcon }

type Props = {
  tabs: ShellTab[]
  /** The open tab, or 'settings'. */
  active: string
  settingsHref: string
  logo: ReactNode
  /** What tapping the logo does, read out by screen readers. */
  switchLabel: string
  onSwitch: () => void
  children: ReactNode
}

export function AppShell({ tabs, active, settingsHref, logo, switchLabel, onSwitch, children }: Props) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-border bg-surface-0/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={onSwitch}
            aria-label={switchLabel}
            title={switchLabel}
            className="mr-auto -ml-2 flex h-11 cursor-pointer items-center rounded-lg px-2 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:mr-2"
          >
            {logo}
          </button>

          {/* Wider screens: tabs live in the header. */}
          <nav aria-label="Sections" className="mr-auto hidden gap-1 sm:flex">
            {tabs.map(({ tab, label, href: to }) => (
              <a
                key={tab}
                href={to}
                aria-current={active === tab ? 'page' : undefined}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-[14px] font-semibold transition-colors',
                  active === tab ? 'bg-surface-2 text-accent' : 'text-ink-muted hover:text-ink',
                )}
              >
                {label}
              </a>
            ))}
          </nav>

          <a
            href={settingsHref}
            aria-label="Settings"
            aria-current={active === 'settings' ? 'page' : undefined}
            className={cn(
              '-mr-2 flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-surface-2',
              active === 'settings' ? 'text-accent' : 'text-ink-secondary',
            )}
          >
            <Settings size={21} aria-hidden="true" />
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-5 pb-[calc(env(safe-area-inset-bottom)+6rem)] sm:px-6 sm:pb-12">
        {children}
      </main>

      {/* Phones: an iOS-style tab bar pinned to the bottom. */}
      <nav
        aria-label="Sections"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface-0/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden"
      >
        <div className="flex h-[52px]">
          {tabs.map(({ tab, label, href: to, icon: Icon }) => {
            const open = active === tab
            return (
              <a
                key={tab}
                href={to}
                aria-current={open ? 'page' : undefined}
                className={cn(
                  'flex flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold',
                  open ? 'text-accent' : 'text-ink-muted',
                )}
              >
                <Icon size={23} strokeWidth={open ? 2.2 : 1.8} aria-hidden="true" />
                {label}
              </a>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

/** iOS-style large title with an optional line under it and a trailing action. */
export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[32px] leading-[1.15] font-bold tracking-tight text-ink sm:text-[34px]">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[15px] text-ink-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

/** Small caps heading above a grouped list, as in iOS Settings. */
export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mt-7 mb-2 flex items-baseline justify-between px-4">
      <h2 className="text-[13px] font-semibold tracking-wide text-ink-muted uppercase">{children}</h2>
      {action}
    </div>
  )
}
