import { ChartColumn, ListChecks, Sprout, X } from 'lucide-react'
import { SdsbWordmark } from '@/components/brand/logo'
import { AppShell, type ShellTab } from '@/components/layout/app-shell'
import { Toast } from '@/components/ui/toast'
import { useBrain } from '@/hooks/use-brain'
import { useSettings } from '@/hooks/use-settings'
import type { ThemeMode } from '@/hooks/use-theme'
import { href, useRoute } from '@/lib/router'
import { supabase } from '@/lib/supabase'
import { switchWorkspace } from '@/lib/switch-workspace'
import { HabitDetailView } from '@/views/habit-detail'
import { HabitsView } from '@/views/habits'
import { HistoryView } from '@/views/history'
import { InsightsView } from '@/views/insights'
import { SettingsView } from '@/views/settings'
import { TaskDetailView } from '@/views/task-detail'
import { TodayView } from '@/views/today'

const TABS: ShellTab[] = [
  { tab: 'today', label: 'Today', href: href.today, icon: ListChecks },
  { tab: 'habits', label: 'Habits', href: href.habits, icon: Sprout },
  { tab: 'insights', label: 'Insights', href: href.insights, icon: ChartColumn },
]

type Props = {
  /** False while Body is showing: the data stays loaded, so flipping back is instant. */
  active: boolean
  email: string
  mode: ThemeMode
  onMode: (m: ThemeMode) => void
}

export function BrainWorkspace({ active, email, mode, onMode }: Props) {
  const brain = useBrain()
  const route = useRoute()
  const settings = useSettings()

  if (!active) return null

  return (
    <AppShell
      tabs={TABS}
      active={route.tab}
      settingsHref={href.settings}
      logo={<SdsbWordmark size={24} />}
      switchLabel="Switch to Body"
      onSwitch={() => void switchWorkspace('body')}
    >
      {brain.error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-3 rounded-xl border border-critical/40 bg-surface-1 px-4 py-3 text-[14px] text-ink"
        >
          <span className="flex-1">
            <span className="font-semibold text-critical">Something didn’t save.</span> {brain.error}
          </span>
          <button type="button" onClick={brain.dismissError} aria-label="Dismiss" className="text-ink-muted hover:text-ink">
            <X size={16} />
          </button>
        </div>
      )}

      {route.tab === 'today' &&
        ('taskId' in route ? <TaskDetailView brain={brain} taskId={route.taskId} /> : <TodayView brain={brain} />)}
      {route.tab === 'habits' &&
        ('habitId' in route ? <HabitDetailView brain={brain} habitId={route.habitId} /> : <HabitsView brain={brain} />)}
      {route.tab === 'insights' && <InsightsView brain={brain} />}
      {route.tab === 'settings' && 'page' in route && <HistoryView />}
      {route.tab === 'settings' && !('page' in route) && (
        <SettingsView
          settings={settings}
          mode={mode}
          onMode={onMode}
          email={email}
          onSignOut={() => void supabase.auth.signOut()}
        />
      )}

      <Toast toast={brain.toast} onDismiss={brain.dismissToast} />
    </AppShell>
  )
}
