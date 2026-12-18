import { PageTitle, SectionLabel } from '@/components/layout/app-shell'
import { AccountCard, AppearancePicker, VersionFooter } from '@/components/settings/shared'
import type { ThemeMode } from '@/hooks/use-theme'
import { supabase } from '@/lib/supabase'

type Props = { email: string; mode: ThemeMode; onMode: (m: ThemeMode) => void }

/** Body's own settings. Units, reminders and credits join as their stages are built. */
export function BodySettingsView({ email, mode, onMode }: Props) {
  return (
    <>
      <PageTitle title="Body settings" />

      <SectionLabel>Appearance</SectionLabel>
      <AppearancePicker mode={mode} onMode={onMode} />

      <SectionLabel>Account</SectionLabel>
      <AccountCard email={email} onSignOut={() => void supabase.auth.signOut()} />

      <VersionFooter name="SDBT" />
    </>
  )
}
