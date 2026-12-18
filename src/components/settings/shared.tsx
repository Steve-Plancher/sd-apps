import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { Segmented } from '@/components/ui/segmented'
import type { ThemeMode } from '@/hooks/use-theme'
import { savedAppIcon, setAppIcon, type AppIcon } from '@/lib/app-icon'
import { APP_VERSION, buildDate, GIT_SHA, releaseUrl } from '@/lib/version'

/* Settings pieces that Brain and Body both show. */

const APPEARANCES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const

export function AppearancePicker({ mode, onMode }: { mode: ThemeMode; onMode: (m: ThemeMode) => void }) {
  return (
    <>
      <div className="glass rounded-[26px] p-1.5">
        <Segmented kind="radios" label="Appearance" value={mode} options={APPEARANCES} onChange={onMode} />
      </div>
      <p className="mt-2 px-4 text-[13px] text-ink-muted">System follows your phone’s light or dark mode.</p>
      <AppIconPicker />
    </>
  )
}

const ICONS = [
  { value: 'light', label: 'Light icon', icon: <IconPicture src="/brand/icon-192.png" /> },
  { value: 'dark', label: 'Dark icon', icon: <IconPicture src="/brand/icon-dark-192.png" /> },
] as const

function IconPicture({ src }: { src: string }) {
  return <img src={src} alt="" width={32} height={32} className="size-8 rounded-lg" />
}

/** A phone copies the icon when the app is added to its Home Screen, so a later change needs adding it again. */
function AppIconPicker() {
  const [icon, setIcon] = useState<AppIcon>(savedAppIcon)
  return (
    <>
      <div className="glass mt-3 rounded-[26px] p-1.5">
        <Segmented kind="radios" label="App icon" value={icon} options={ICONS} onChange={(next) => { setIcon(next); setAppIcon(next) }} />
      </div>
      <p className="mt-2 px-4 text-[13px] text-ink-muted">
        This changes the browser tab right away. For the Home Screen on iPhone, choose it here in Safari, then tap Share and Add to Home Screen.
      </p>
    </>
  )
}

export function AccountCard({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  return (
    <div className="glass divide-y divide-border rounded-[26px]">
      <div className="px-4 py-3">
        <p className="text-[13px] text-ink-muted">Signed in as</p>
        <p className="mt-0.5 truncate text-[16px] text-ink">{email}</p>
      </div>
      <button
        type="button"
        onClick={onSignOut}
        className="flex min-h-[52px] w-full items-center gap-2 rounded-b-[26px] px-4 text-[16px] font-semibold text-critical hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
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
