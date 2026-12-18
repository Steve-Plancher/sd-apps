import { useState } from 'react'
import { panel, secondary } from '@/body/components/measure/fields'
import {
  GoalFields, PersonalFields, SafetyFields, ScheduleFields,
} from '@/body/components/measure/profile-fields'
import { personalError, profileDraft, profilePatch, scheduleError, type ProfileDraft } from '@/body/lib/measure'
import { bodyHrefTo } from '@/body/router'
import { useStore } from '@/body/store'
import type { Rec } from '@/body/types'

type Group = 'goal' | 'schedule' | 'personal' | 'safety'

export function ProfileEditor({ profile }: { profile: Rec<'profile'> }) {
  const store = useStore()
  const [pending, setPending] = useState<Partial<Record<Group, Partial<ProfileDraft>>>>({})
  const [noteInput, setNoteInput] = useState<string>()
  const [status, setStatus] = useState('')
  const draft = { ...profileDraft(profile), ...pending.goal, ...pending.schedule, ...pending.personal, ...pending.safety }
  if (noteInput?.trim() === draft.goalNote) draft.goalNote = noteInput
  const scheduleIssue = scheduleError(draft)
  const personalIssue = personalError(draft)

  async function update(patch: Partial<ProfileDraft>, group: Group) {
    const current = store.all('profile').find((entry) => entry.id === profile.id)
    if (!current) return
    const changes = { ...pending[group], ...patch }
    const next = { ...profileDraft(current), ...changes }
    if (patch.goalNote !== undefined) setNoteInput(patch.goalNote)
    if ((group === 'schedule' && scheduleError(next)) || (group === 'personal' && personalError(next))) {
      setPending({ ...pending, [group]: changes })
      setStatus('')
      return
    }
    const heightEdited = patch.lengthUnit === undefined && ('cm' in patch || 'feet' in patch || 'inches' in patch)
    // The field keeps showing what was typed while the database stores it.
    setPending((now) => ({ ...now, [group]: changes }))
    const saved = await store.update('profile', profile.id, (stored) => stored && { ...stored, ...profilePatch(next, changes, heightEdited) })
    if (saved) setPending((now) => now[group] === changes ? { ...now, [group]: undefined } : now)
    setStatus(saved ? 'Profile updated.' : 'The change could not be saved.')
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
