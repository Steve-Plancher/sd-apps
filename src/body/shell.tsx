import type { ReactNode } from 'react'
import { Stage } from '@/body/stage'
import { SdbtWordmark } from '@/components/brand/logo'
import type { ShellTab } from '@/components/layout/stage-shell'
import { StageShell } from '@/components/layout/stage-shell'

export { PageTitle, SectionLabel } from '@/components/layout/stage-shell'

type Props = { tabs: ShellTab[]; active: string; settingsHref: string; onSwitch: () => void; children: ReactNode }

/** Body's frame: the 3D body fills the screen, and everything else floats over it. */
export const BodyShell = (props: Props) =>
  <StageShell {...props} stage={<Stage />} logo={<SdbtWordmark size={24} />} switchLabel="Switch to Brain" />
