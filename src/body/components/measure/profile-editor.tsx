import { useState } from 'react'
import { panel, secondary } from '@/body/components/measure/fields'
import {
  GoalFields, PersonalFields, SafetyFields, ScheduleFields,
} from '@/body/components/measure/profile-fields'
import { personalError, profileAnswers, profileDraft, scheduleError, type ProfileDraft } from '@/body/lib/measure'
import { bodyHrefTo } from '@/body/router'
import { useStore } from '@/body/store'
import type { Rec } from '@/body/types'

export function ProfileEditor({ profile }: { profile: Rec<'profile'> }) {
  const store = useStore()
  const [draft, setDraft] = useState(() => profileDraft(profile))
  const [status, setStatus] = useState('')
  const scheduleIssue = scheduleError(draft)
  const personalIssue = personalError(draft)

  function update(patch: Partial<ProfileDraft>, group: 'goal' | 'schedule' | 'personal' | 'safety') {
    const next = { ...draft, ...patch }
    setDraft(next)
    const current = store.all('profile').find((entry) => entry.id === profile.id)
    if (!current) return
    const answers = profileAnswers(next)
    const { goal, goalNote, weeklyTarget, likelyDays, likelyTime, birthday, gender, bodyModel, heightCm, lengthUnit, weightUnit, safetyFlag } = answers
    const fields = {
      goal: { goal, goalNote },
      schedule: { weeklyTarget, likelyDays, likelyTime },
      personal: {
        birthday, gender, bodyModel, lengthUnit, weightUnit,
        heightCm: 'lengthUnit' in patch || !('cm' in patch || 'feet' in patch || 'inches' in patch) ? current.heightCm : heightCm,
      },
      safety: { safetyFlag },
    }
    if ((group === 'schedule' && scheduleError(next)) || (group === 'personal' && personalError(next))) {
      setStatus('')
      return
    }
    store.put('profile', profile.id, { ...current, ...fields[group] })
    setStatus(store.error ? 'The change could not be saved.' : 'Profile updated.')
  }

  return (
    <div className="space-y-4">
      <section className={`${panel} space-y-3`}>
        <h2 className="text-[18px] font-bold text-ink">Your goal</h2>
        <GoalFields draft={draft} update={(patch) => update(patch, 'goal')} />
      </section>
      <section className={`${panel} space-y-3`}>
        <h2 className="text-[18px] font-bold text-ink">Gym visits</h2>
        <ScheduleFields draft={draft} update={(patch) => update(patch, 'schedule')} />
        {scheduleIssue && <p role="status" className="text-[14px] text-critical">{scheduleIssue}</p>}
      </section>
      <section className={`${panel} space-y-3`}>
        <h2 className="text-[18px] font-bold text-ink">About you</h2>
        <PersonalFields draft={draft} update={(patch) => update(patch, 'personal')} />
        {personalIssue && <p role="status" className="text-[14px] text-critical">{personalIssue}</p>}
      </section>
      <section className={`${panel} space-y-3`}>
        <h2 className="text-[18px] font-bold text-ink">Safety check</h2>
        <SafetyFields draft={draft} update={(patch) => update(patch, 'safety')} />
      </section>
      <div className="flex flex-wrap gap-1">
        <a href={bodyHrefTo('body', 'weight')} className={secondary}>Weight history</a>
        <a href={bodyHrefTo('body', 'tape')} className={secondary}>Tape history</a>
      </div>
      <p role="status" className="text-[14px] text-ink-secondary empty:sr-only">{status}</p>
    </div>
  )
}
