import { useEffect, useState } from 'react'
import { ChartColumn, Dumbbell, PersonStanding, Ruler, Utensils } from 'lucide-react'
import { ErrorBoundary } from '@/body/components/error-boundary'
import { getToken } from '@/body/cloud'
import { AppMotion, PageIn, useTabPop } from '@/body/motion'
import { bodyHref, useBodyRoute } from '@/body/router'
import { BodyStoreProvider, openBodyStore, useProfile, useStore, useStoreError } from '@/body/store'
import { bodyApiUrl, startSync, type SyncState } from '@/body/sync'
import { BodyView } from '@/body/views/body'
import { HomeView } from '@/body/views/home'
import { NutritionView } from '@/body/views/nutrition'
import { ProgressView } from '@/body/views/progress'
import { BodySettingsView } from '@/body/views/settings'
import { SetupView } from '@/body/views/setup'
import { TrainingView } from '@/body/views/training'
import { BodyShell } from '@/body/shell'
import { WhatsNew } from '@/components/whats-new'
import type { ShellTab } from '@/components/layout/stage-shell'
import type { ThemeMode } from '@/hooks/use-theme'
import { switchWorkspace } from '@/lib/switch-workspace'

const TABS: ShellTab[] = [
  { tab: 'training', label: 'Training', href: bodyHref.training, icon: Dumbbell },
  { tab: 'nutrition', label: 'Nutrition', href: bodyHref.nutrition, icon: Utensils },
  { tab: 'home', label: 'Home', href: bodyHref.home, icon: PersonStanding },
  { tab: 'body', label: 'Body', href: bodyHref.body, icon: Ruler },
  { tab: 'progress', label: 'Progress', href: bodyHref.progress, icon: ChartColumn },
]

const VIEWS = {
  home: HomeView,
  training: TrainingView,
  nutrition: NutritionView,
  body: BodyView,
  progress: ProgressView,
}

type Props = { userId: string; email: string; mode: ThemeMode; onMode: (m: ThemeMode) => void }

/** Open the account's saved data ahead of the flip, so the first screen is ready with it. */
export const prepareBody = (userId: string) => openBodyStore(userId)

/** The Body side (SDBT). It never imports Brain's data hooks or API. */
export default function BodyWorkspace({ userId, ...props }: Props) {
  return (
    <BodyStoreProvider userId={userId}>
      <AppMotion><Shell userId={userId} {...props} /></AppMotion>
    </BodyStoreProvider>
  )
}

function Shell({ userId, email, mode, onMode }: Props) {
  const { tab, id } = useBodyRoute()
  const saveError = useStoreError()
  const profile = useProfile()
  const store = useStore()
  const [sync, setSync] = useState<SyncState>(bodyApiUrl ? 'syncing' : 'off')
  useEffect(() => (bodyApiUrl ? startSync(store, bodyApiUrl, getToken, setSync) : undefined), [store])
  // On a new device the profile may be on its way, so don't ask for setup again yet.
  const arriving = !profile && sync === 'syncing' && store.cursor === 0
  // Slide in from the side the tab is on; pages within a tab just rise.
  const [seen, setSeen] = useState({ tab, slide: 0 })
  if (seen.tab !== tab) {
    const at = (t: string) => TABS.findIndex((x) => x.tab === t)
    setSeen({ tab, slide: at(tab) < 0 || at(seen.tab) < 0 ? 0 : at(tab) > at(seen.tab) ? 18 : -18 })
  }
  const slide = seen.tab === tab ? seen.slide : 0
  useTabPop(tab)
  const View = tab === 'settings' ? null : VIEWS[tab]

  return (
    <BodyShell
      // Nothing to open before setup, and setup's buttons need the room.
      tabs={profile ? TABS : []}
      active={tab}
      settingsHref={bodyHref.settings}
      onSwitch={() => void switchWorkspace('brain')}
    >
      {saveError && (
        <p role="alert" className="glass mb-4 rounded-2xl px-4 py-3 text-[14px] text-ink">
          {saveError}
        </p>
      )}
      {!View ? (
        <PageIn key={id ?? ''} slide={slide}>
          <BodySettingsView id={id} userId={userId} email={email} mode={mode} onMode={onMode} sync={sync} />
        </PageIn>
      ) : profile ? (
        <ErrorBoundary key={`${tab}/${id ?? ''}`}>
          <PageIn slide={slide}><View id={id} /></PageIn>
        </ErrorBoundary>
      ) : arriving ? (
        <p role="status" className="py-20 text-center text-[16px] text-ink-secondary">Getting your data…</p>
      ) : (
        <PageIn><SetupView userId={userId} /></PageIn>
      )}
      <WhatsNew app="body" who={profile ? 'ready' : arriving ? 'wait' : 'new'} />
    </BodyShell>
  )
}
