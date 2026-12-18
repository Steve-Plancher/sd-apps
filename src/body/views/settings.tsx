import { BadgeCheck, Sparkles, UserRound } from 'lucide-react'
import { Reminders, Sharing } from '@/body/components/settings/connected'
import { card, CheckRow, LinkRow, note } from '@/body/components/settings/ui'
import { YourData } from '@/body/components/settings/your-data'
import { setFollowsAppearance, useFollowsAppearance } from '@/body/look'
import { bodyHrefTo } from '@/body/router'
import { useProfile } from '@/body/store'
import type { SyncState } from '@/body/sync'
import { CreditsView } from '@/body/views/credits'
import { PlanView } from '@/body/views/plan'
import { PageTitle, SectionLabel } from '@/body/shell'
import { AccountCard, AppearancePicker, VersionFooter } from '@/components/settings/shared'
import type { ThemeMode } from '@/hooks/use-theme'
import { supabase } from '@/lib/supabase'

type Props = { id?: string; userId: string; email: string; mode: ThemeMode; onMode: (m: ThemeMode) => void; sync: SyncState }

export function BodySettingsView({ id, userId, email, mode, onMode, sync }: Props) {
  const profile = useProfile()
  const follows = useFollowsAppearance()
  if (id === 'credits') return <CreditsView />
  if (id === 'plan') return <PlanView />
  return (
    <>
      <PageTitle title="Body settings" />

      <SectionLabel>You</SectionLabel>
      <div className={`${card} divide-y divide-border`}>
        {profile && <LinkRow href={bodyHrefTo('body', 'profile')} icon={<UserRound size={20} />}>Goal, weekly visits and units</LinkRow>}
        <LinkRow href={bodyHrefTo('settings', 'plan')} icon={<Sparkles size={20} />}>Build a workout</LinkRow>
      </div>

      {sync !== 'off' && (
        <>
          <SectionLabel>Reminders</SectionLabel>
          <Reminders />
          <SectionLabel>Sharing</SectionLabel>
          <Sharing userId={userId} />
        </>
      )}

      <SectionLabel>Your data</SectionLabel>
      <YourData sync={sync} />

      <SectionLabel>Appearance</SectionLabel>
      <AppearancePicker mode={mode} onMode={onMode} />
      <div className={`${card} mt-3`}><CheckRow label="Use this in Body too" on={follows} onChange={setFollowsAppearance} /></div>
      <p className={note}>Off keeps Body dark, where the 3D body looks best. On gives it light panels when the app is light.</p>

      <SectionLabel>Account</SectionLabel>
      <AccountCard email={email} onSignOut={() => void supabase.auth.signOut()} />

      <SectionLabel>About</SectionLabel>
      <div className={card}>
        <LinkRow href={bodyHrefTo('settings', 'credits')} icon={<BadgeCheck size={20} />}>Credits</LinkRow>
      </div>
      <VersionFooter name="SDBT" />
    </>
  )
}
