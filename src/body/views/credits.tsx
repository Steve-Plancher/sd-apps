import { ChevronLeft } from 'lucide-react'
import { card } from '@/body/components/settings/ui'
import media from '@/body/data/media.json'
import { exerciseName } from '@/body/lib/training'
import { bodyHref } from '@/body/router'
import { PageTitle, SectionLabel } from '@/components/layout/app-shell'

const link = 'font-semibold text-accent underline underline-offset-2'

/** Credits the licences require, including the download offer for the share-alike 3D model. */
export function CreditsView() {
  return (
    <>
      <a href={bodyHref.settings} className="-ml-2 inline-flex h-11 items-center gap-1 px-2 text-[15px] font-semibold text-accent">
        <ChevronLeft size={18} aria-hidden="true" /> Settings
      </a>
      <PageTitle title="Credits" />
      <SectionLabel>3D body</SectionLabel>
      <div className={`${card} space-y-2 p-4 text-[15px] text-ink-secondary`}>
        <p>
          <a className={link} href="https://github.com/MervinR07/open-anatomy-3d">Open Anatomy 3D</a>, based on BodyParts3D © The Database Center
          for Life Science, <a className={link} href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Female body from MakeHuman, CC0.
        </p>
        <p>
          Lats, abs, biceps and triceps from <a className={link} href="https://github.com/Charleeh/ecorche">Écorché</a>, based on BodyParts3D and
          Z-Anatomy by Gauthier Kervyn, <a className={link} href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.
        </p>
        <p>
          Both were combined, simplified, reshaped and recolored for SDBT. The resulting models are offered under CC BY-SA 4.0:{' '}
          <a className={link} href="/body/model/male.glb" download>male</a>, <a className={link} href="/body/model/female.glb" download>female</a>.
        </p>
        <p>For illustration only, not for diagnosis.</p>
      </div>
      <SectionLabel>Measuring photos</SectionLabel>
      <p className={`${card} p-4 text-[15px] text-ink-secondary`}>
        US Army Natick Soldier Research, Development and Engineering Center, Measurer’s Handbook, NATICK/TR-11/017. Approved for public release.
      </p>
      <SectionLabel>Exercise videos and pictures</SectionLabel>
      <div className={`${card} p-4 text-[15px] text-ink-secondary`}>
        <p>From <a className={link} href="https://wger.de">wger.de</a>, shortened and made smaller for SDBT.</p>
        <ul className="mt-2 space-y-1 text-[13px]">
          {Object.entries(media).map(([id, m]) => <li key={id}>{exerciseName(id)}: {m.author}, {m.license}</li>)}
        </ul>
      </div>
    </>
  )
}
