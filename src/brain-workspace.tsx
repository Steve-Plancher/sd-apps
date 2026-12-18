import { useState } from 'react'
import { ChartColumn, ListChecks, Sprout, X } from 'lucide-react'
import { SdsbWordmark } from '@/components/brand/logo'
import { RingsStage } from '@/brain/stage'
import { StageShell, type ShellTab } from '@/components/layout/stage-shell'
import { AppMotion, PageIn, useTabPop } from '@/components/motion'
import { WhatsNew } from '@/components/whats-new'
import { Toast } from '@/components/ui/toast'
import { useBrain } from '@/hooks/use-brain'
import { useSettings } from '@/hooks/use-settings'
import type { ThemeMode } from '@/hooks/use-theme'
import { href, useRoute } from '@/lib/router'
import { signOut } from '@/lib/sign-out'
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
  const settings = useSettings()

  if (!active) return null
  return <AppMotion><Screen brain={brain} settings={settings} email={email} mode={mode} onMode={onMode} /></AppMotion>
}

type ScreenProps = Omit<Props, 'active'> & { brain: ReturnType<typeof useBrain>; settings: ReturnType<typeof useSettings> }

function Screen({ brain, settings, email, mode, onMode }: ScreenProps) {
  const route = useRoute()
  // Slide in from the side the tab is on; pages within a tab just rise.
  const [seen, setSeen] = useState({ tab: route.tab, slide: 0 })
  if (seen.tab !== route.tab) {
    const at = (t: string) => TABS.findIndex((x) => x.tab === t)
    setSeen({ tab: route.tab, slide: at(route.tab) < 0 || at(seen.tab) < 0 ? 0 : at(route.tab) > at(seen.tab) ? 18 : -18 })
  }
  const slide = seen.tab === route.tab ? seen.slide : 0
  const page = `${route.tab}/${'taskId' in route ? route.taskId : 'habitId' in route ? route.habitId : 'page' in route ? route.page : ''}`
  useTabPop(route.tab)

  return (
    <StageShell
      stage={<RingsStage />}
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
          className="mb-4 flex items-start gap-3 glass rounded-2xl px-4 py-3 text-[14px] text-ink"
        >
          <span className="flex-1">
            <span className="font-semibold text-critical">Something didn’t save.</span> {brain.error}
          </span>
          <button type="button" onClick={brain.dismissError} aria-label="Dismiss" className="text-ink-muted hover:text-ink">
            <X size={16} />
          </button>
        </div>
      )}

      <PageIn key={page} slide={slide}>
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
          onSignOut={() => void signOut()}
        />
      )}

      </PageIn>

      <Toast toast={brain.toast} onDismiss={brain.dismissToast} />
      <WhatsNew app="brain" />
    </StageShell>
  )
}
