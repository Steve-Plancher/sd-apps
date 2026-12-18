import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { AllUpdates } from '@/components/whats-new'
import { Segmented } from '@/components/ui/segmented'
import type { ThemeMode } from '@/hooks/use-theme'
import { iconPicture, savedAppIcon, setAppIcon, type AppIcon } from '@/lib/app-icon'
import type { Workspace } from '@/lib/workspace'
import { APP_VERSION, buildDate, GIT_SHA, releaseUrl } from '@/lib/version'

/* Settings pieces that Brain and Body both show. */

const NAMES: Record<Workspace, string> = { brain: 'SDSB', body: 'SDBT' }
const APPEARANCES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const

export function AppearancePicker({ app, mode, onMode }: { app: Workspace; mode: ThemeMode; onMode: (m: ThemeMode) => void }) {
  return (
    <>
      <div className="glass rounded-[26px] p-1.5">
        <Segmented kind="radios" label="Appearance" value={mode} options={APPEARANCES} onChange={onMode} />
      </div>
      <p className="mt-2 px-4 text-[13px] text-ink-muted">System follows your phone’s light or dark mode. This is only for {NAMES[app]}; {NAMES[app === 'body' ? 'brain' : 'body']} has its own.</p>
      <AppIconPicker app={app} />
    </>
  )
}

/** A phone copies the icon when the app is added to its Home Screen, so a later change needs adding it again. */
function AppIconPicker({ app }: { app: Workspace }) {
  const [icon, setIcon] = useState<AppIcon>(() => savedAppIcon(app))
  const options = (['light', 'dark'] as const).map((value) => ({
    value, label: value === 'light' ? 'Light icon' : 'Dark icon',
    icon: <img src={iconPicture(app, value)} alt="" width={32} height={32} className="size-8 rounded-lg" />,
  }))
  return (
    <>
      <div className="glass mt-3 rounded-[26px] p-1.5">
        <Segmented kind="radios" label="App icon" value={icon} options={options} onChange={(next) => { setIcon(next); setAppIcon(app, next) }} />
      </div>
      <p className="mt-2 px-4 text-[13px] text-ink-muted">
        This changes the browser tab right away. For the Home Screen on iPhone, open {NAMES[app]} in Safari, choose it here, then tap Share and Add to Home Screen.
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

export function VersionFooter({ app }: { app: Workspace }) {
  const [updates, setUpdates] = useState(false)
  return (
    <footer className="mt-8 text-center">
      <p className="text-[15px] font-semibold text-ink">
        {NAMES[app]}{' '}
        <a href={releaseUrl} target="_blank" rel="noreferrer" className="text-accent">
          v{APP_VERSION}
        </a>
      </p>
      <p className="mt-0.5 text-[13px] text-ink-muted tabular-nums">
        {GIT_SHA} · {buildDate()}
      </p>
      <button type="button" onClick={() => setUpdates(true)}
        className="mt-1 min-h-11 rounded-2xl px-4 text-[14px] font-semibold text-accent hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent">
        See all updates
      </button>
      {updates && <AllUpdates app={app} onClose={() => setUpdates(false)} />}
    </footer>
  )
}
