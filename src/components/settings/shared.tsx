import { LogOut } from 'lucide-react'
import type { ThemeMode } from '@/hooks/use-theme'
import { cn } from '@/lib/utils'
import { APP_VERSION, buildDate, GIT_SHA, releaseUrl } from '@/lib/version'

/* Settings pieces that Brain and Body both show. */

export function AppearancePicker({ mode, onMode }: { mode: ThemeMode; onMode: (m: ThemeMode) => void }) {
  return (
    <>
      <div role="radiogroup" aria-label="Appearance" className="flex gap-1 rounded-xl bg-surface-2 p-1">
        {(
          [
            ['system', 'System'],
            ['light', 'Light'],
            ['dark', 'Dark'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => onMode(value)}
            className={cn(
              'h-10 flex-1 rounded-lg text-[15px] font-semibold transition-colors',
              mode === value ? 'bg-surface-1 text-ink shadow-sm' : 'text-ink-muted hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-2 px-4 text-[13px] text-ink-muted">System follows your phone’s light or dark mode.</p>
    </>
  )
}

export function AccountCard({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface-1">
      <div className="border-b border-border px-4 py-3">
        <p className="text-[13px] text-ink-muted">Signed in as</p>
        <p className="mt-0.5 truncate text-[16px] text-ink">{email}</p>
      </div>
      <button
        type="button"
        onClick={onSignOut}
        className="flex min-h-[52px] w-full items-center gap-2 px-4 text-[16px] font-semibold text-critical"
      >
        <LogOut size={18} aria-hidden="true" />
        Sign out
      </button>
    </div>
  )
}

export function VersionFooter({ name }: { name: string }) {
  return (
    <footer className="mt-8 text-center">
      <p className="text-[15px] font-semibold text-ink">
        {name}{' '}
        <a href={releaseUrl} target="_blank" rel="noreferrer" className="text-accent">
          v{APP_VERSION}
        </a>
      </p>
      <p className="mt-0.5 text-[13px] text-ink-muted tabular-nums">
        {GIT_SHA} · {buildDate()}
      </p>
    </footer>
  )
}
