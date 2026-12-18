import { ChartColumn, Dumbbell, PersonStanding, Ruler, Utensils } from 'lucide-react'
import { bodyHref, useBodyRoute } from '@/body/router'
import { BodyStoreProvider, useStoreError } from '@/body/store'
import { BodyView } from '@/body/views/body'
import { HomeView } from '@/body/views/home'
import { NutritionView } from '@/body/views/nutrition'
import { ProgressView } from '@/body/views/progress'
import { BodySettingsView } from '@/body/views/settings'
import { TrainingView } from '@/body/views/training'
import { SdbtWordmark } from '@/components/brand/logo'
import { AppShell, type ShellTab } from '@/components/layout/app-shell'
import type { ThemeMode } from '@/hooks/use-theme'
import { switchWorkspace } from '@/lib/switch-workspace'

const TABS: ShellTab[] = [
  { tab: 'home', label: 'Home', href: bodyHref.home, icon: PersonStanding },
  { tab: 'training', label: 'Training', href: bodyHref.training, icon: Dumbbell },
  { tab: 'nutrition', label: 'Nutrition', href: bodyHref.nutrition, icon: Utensils },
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

/** The Body side (SDBT). It never imports Brain's data hooks or API. */
export default function BodyWorkspace({ userId, ...props }: Props) {
  return (
    <BodyStoreProvider userId={userId}>
      <Shell {...props} />
    </BodyStoreProvider>
  )
}

function Shell({ email, mode, onMode }: Omit<Props, 'userId'>) {
  const { tab, id } = useBodyRoute()
  const saveError = useStoreError()
  const View = tab === 'settings' ? null : VIEWS[tab]

  return (
    <AppShell
      tabs={TABS}
      active={tab}
      settingsHref={bodyHref.settings}
      logo={<SdbtWordmark size={24} />}
      switchLabel="Switch to Brain"
      onSwitch={() => void switchWorkspace('brain')}
    >
      {saveError && (
        <p role="alert" className="mb-4 rounded-xl border border-critical/40 bg-surface-1 px-4 py-3 text-[14px] text-ink">
          {saveError}
        </p>
      )}
      {View ? <View id={id} /> : <BodySettingsView email={email} mode={mode} onMode={onMode} />}
    </AppShell>
  )
}
