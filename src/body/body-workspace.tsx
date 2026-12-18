import { ChartColumn, Dumbbell, PersonStanding, Ruler, Utensils } from 'lucide-react'
import { bodyHref, useBodyRoute, type BodyTab } from '@/body/router'
import { BodySettingsView } from '@/body/views/settings'
import { SdbtWordmark } from '@/components/brand/logo'
import { AppShell, PageTitle, type ShellTab } from '@/components/layout/app-shell'
import type { ThemeMode } from '@/hooks/use-theme'
import { switchWorkspace } from '@/lib/switch-workspace'

const TABS: ShellTab[] = [
  { tab: 'home', label: 'Home', href: bodyHref.home, icon: PersonStanding },
  { tab: 'training', label: 'Training', href: bodyHref.training, icon: Dumbbell },
  { tab: 'nutrition', label: 'Nutrition', href: bodyHref.nutrition, icon: Utensils },
  { tab: 'body', label: 'Body', href: bodyHref.body, icon: Ruler },
  { tab: 'progress', label: 'Progress', href: bodyHref.progress, icon: ChartColumn },
]

/** What each tab will hold, until its stage is built. */
const COMING: Record<Exclude<BodyTab, 'settings'>, { title: string; text: string }> = {
  home: { title: 'Home', text: 'Your 3D body, with today’s muscles lit up, will be here.' },
  training: { title: 'Training', text: 'Your next workout will be ready here, one exercise at a time.' },
  nutrition: { title: 'Nutrition', text: 'Describe or photograph a meal here to log it.' },
  body: { title: 'Body', text: 'Sleep, weight and tape measurements will be logged here.' },
  progress: { title: 'Progress', text: 'Visits, strength and body trends will be here.' },
}

type Props = { email: string; mode: ThemeMode; onMode: (m: ThemeMode) => void }

/** The Body side (SDBT). It never imports Brain's data hooks or API. */
export default function BodyWorkspace({ email, mode, onMode }: Props) {
  const { tab } = useBodyRoute()

  return (
    <AppShell
      tabs={TABS}
      active={tab}
      settingsHref={bodyHref.settings}
      logo={<SdbtWordmark size={24} />}
      switchLabel="Switch to Brain"
      onSwitch={() => void switchWorkspace('brain')}
    >
      {tab === 'settings' ? (
        <BodySettingsView email={email} mode={mode} onMode={onMode} />
      ) : (
        <>
          <PageTitle title={COMING[tab].title} />
          <div className="rounded-2xl border border-border bg-surface-1 p-5">
            <p className="text-[16px] font-semibold text-ink">Not built yet</p>
            <p className="mt-1 text-[15px] text-ink-secondary">{COMING[tab].text}</p>
          </div>
        </>
      )}
    </AppShell>
  )
}
