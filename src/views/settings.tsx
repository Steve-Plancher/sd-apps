import { ChevronRight, History } from 'lucide-react'
import { NotificationsCard } from '@/brain/settings/notifications-card'
import { TaskReminders } from '@/brain/settings/task-reminders'
import { PageTitle, SectionLabel } from '@/components/layout/stage-shell'
import { AccountCard, AppearancePicker, VersionFooter } from '@/components/settings/shared'
import type { Settings } from '@/hooks/use-settings'
import type { ThemeMode } from '@/hooks/use-theme'
import { href } from '@/lib/router'

type Props = {
  settings: Settings
  mode: ThemeMode
  onMode: (m: ThemeMode) => void
  email: string
  onSignOut: () => void
}

export function SettingsView({ settings, mode, onMode, email, onSignOut }: Props) {
  return (
    <div className="mx-auto w-full max-w-[26rem] split:mx-0" data-gap="">
      <PageTitle title="Settings" />

      <SectionLabel>Appearance</SectionLabel>
      <AppearancePicker app="brain" mode={mode} onMode={onMode} />

      <SectionLabel>Notifications</SectionLabel>
      <NotificationsCard />

      <SectionLabel>Remind me about tasks</SectionLabel>
      <TaskReminders settings={settings} />

      <SectionLabel>History</SectionLabel>
      <a
        href={href.history}
        className="glass flex min-h-[52px] items-center gap-3 rounded-[26px] px-4 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <History size={20} className="text-accent" aria-hidden="true" />
        <span className="flex-1 text-[16px] text-ink">Completed tasks</span>
        <ChevronRight size={18} className="text-ink-muted" aria-hidden="true" />
      </a>
      <p className="mt-2 px-4 text-[13px] text-ink-muted">
        Every task you’ve ticked off, including each time a repeating task came round.
      </p>

      <SectionLabel>Account</SectionLabel>
      <AccountCard email={email} onSignOut={onSignOut} />

      <VersionFooter name="SDSB" />
    </div>
  )
}
