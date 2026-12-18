import { ageOn, dayKey } from '@/body/lib/week'
import { ChevronLeft } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getToken } from '@/body/cloud'
import { card, field, primary, quiet } from '@/body/components/settings/ui'
import { WatchHow } from '@/body/components/exercise-media'
import { EXERCISE_BY_ID } from '@/body/data/exercises'
import { AI_WAKE_MS, aiConfigured, AiError, draftRoutine, installRoutine } from '@/body/lib/ai'
import { exerciseName, planLabel } from '@/body/lib/training'
import { bodyHref, bodyHrefTo } from '@/body/router'
import { newId, useProfile, useStore } from '@/body/store'
import { MUSCLES, type Routine } from '@/body/types'
import { PageTitle } from '@/components/layout/app-shell'
import { cn } from '@/lib/utils'

const EQUIPMENT = { machine: 'Machines', cable: 'Cables', dumbbell: 'Dumbbells', barbell: 'Barbells', bodyweight: 'Bodyweight' } as const

/** Say a goal, get a draft from the local AI, and use it only after looking it over. */
export function PlanView() {
  const store = useStore()
  const profile = useProfile()
  const [note, setNote] = useState(profile?.goalNote ?? '')
  const [equipment, setEquipment] = useState<string[]>(['machine', 'cable'])
  const [draft, setDraft] = useState<{ routine: Routine; id: string } | null>(null)
  const [busy, setBusy] = useState<'asking' | 'waking' | null>(null)
  const [message, setMessage] = useState('')
  const request = useRef<AbortController | null>(null)
  const previous = useRef(new Set<string>())
  useEffect(() => () => request.current?.abort(), [])

  const ask = async () => {
    if (!profile || request.current || profile.safetyFlag !== false || !equipment.length) return
    const controller = new AbortController()
    request.current = controller
    setBusy('asking')
    setMessage('')
    setDraft(null)
    const waking = setTimeout(() => setBusy('waking'), AI_WAKE_MS)
    try {
      const routine = await draftRoutine({
        goal: profile.goal, note: note.trim(), weeklyVisits: profile.weeklyTarget, equipment, age: ageOn(profile.birthday, dayKey()), safetyFlag: profile.safetyFlag,
      }, getToken, controller.signal)
      if (!controller.signal.aborted) setDraft({ routine, id: newId() })
    } catch (e) {
      if (!controller.signal.aborted) setMessage(e instanceof AiError ? e.message : 'That didn’t work. Try again later.')
    } finally {
      clearTimeout(waking)
      request.current = null
      if (!controller.signal.aborted) setBusy(null)
    }
  }

  const use = async () => {
    if (!draft || store.all('profile').find(({ id }) => id === profile?.id)?.safetyFlag !== false) return
    const current = store.all('routine')
    const replaced = current.filter(({ active, id }) => id !== draft.id && (active || previous.current.has(id)))
    previous.current = new Set(replaced.map(({ id }) => id))
    const installed = await installRoutine(draft.routine, draft.id, replaced, async (id, routine) => {
      const saved = await store.put('routine', id, routine)
      if (saved && id !== draft.id) previous.current.delete(id)
      return saved
    })
    if (installed) window.location.hash = bodyHref.training
    else setMessage('This device couldn’t finish saving the workout. Try again once there’s space.')
  }

  return (
    <>
      <a href={bodyHref.settings} className="-ml-2 inline-flex h-11 items-center gap-1 px-2 text-[15px] font-semibold text-accent">
        <ChevronLeft size={18} aria-hidden="true" /> Settings
      </a>
      <PageTitle title="Build a workout" />
      {!aiConfigured() ? (
        <div className={`${card} p-4 text-[15px] text-ink-secondary`}>
          <p>The workout AI isn’t connected yet. Your current workout keeps working, and you can change it yourself.</p>
          <a href={bodyHrefTo('training', 'routine')} className={`${quiet} mt-2 w-fit`}>Edit my workout</a>
        </div>
      ) : profile?.safetyFlag !== false ? (
        <p className={`${card} p-4 text-[15px] text-ink-secondary`}>
          {profile?.safetyFlag ? 'Please check with your doctor before you start. Once they’ve cleared you, update your answers in your Body profile.'
            : 'Finish the safety check in Body before asking for a workout.'}
          <a href={bodyHrefTo('body', 'profile')} className={`${quiet} mt-2 w-fit`}>Open Body profile</a>
        </p>
      ) : (
        <form className={`${card} space-y-4 p-4`} onSubmit={(e) => { e.preventDefault(); void ask() }}>
          <label className="block text-[15px] font-semibold text-ink">
            What do you want from it?
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3}
              placeholder="For example: stronger legs, 30 minutes"
              className={`${field} mt-1 h-auto py-2 font-normal`} />
          </label>
          <fieldset>
            <legend className="text-[15px] font-semibold text-ink">What can you use?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {Object.entries(EQUIPMENT).map(([id, label]) => {
                const on = equipment.includes(id)
                return (
                  <button key={id} type="button" aria-pressed={on} onClick={() => setEquipment(on ? equipment.filter((x) => x !== id) : [...equipment, id])}
                    className={cn('h-11 rounded-xl border px-4 text-[15px] font-semibold', on ? 'border-accent bg-accent text-accent-ink' : 'border-border text-ink')}>
                    {label}
                  </button>
                )
              })}
            </div>
          </fieldset>
          <button type="submit" disabled={!!busy || !equipment.length} className={primary}>
            {busy === 'waking' ? 'Waking up the AI…' : busy ? 'Asking…' : draft ? 'Try another' : 'Draft a workout'}
          </button>
        </form>
      )}
      <p role="status" className={message ? 'mt-3 px-4 text-[15px] text-ink-secondary' : 'sr-only'}>{message}</p>
      {draft && profile?.safetyFlag === false && (
        <section aria-label="Draft workout" className={`${card} mt-4 p-4`}>
          <h2 className="text-[20px] font-bold text-ink">{draft.routine.name}</h2>
          <p className="text-[14px] text-ink-muted">A draft from your AI. Look it over before you use it.</p>
          <ul className="mt-3 divide-y divide-border">
            <li className="py-2 text-[15px] text-ink-secondary">Warm-up, {draft.routine.warmupMinutes} minutes</li>
            {draft.routine.items.map((item) => (
              <li key={item.exerciseId} className="flex items-center gap-2 py-2">
                <span className="flex-1">
                  <span className="block text-[16px] font-semibold text-ink">{exerciseName(item.exerciseId)}</span>
                  <span className="block text-[13px] text-ink-muted">
                    {planLabel(item)} · {EXERCISE_BY_ID[item.exerciseId]?.main.map((m) => MUSCLES[m]).join(', ')}
                  </span>
                </span>
                <WatchHow exerciseId={item.exerciseId} />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[14px] text-ink-secondary">
            Short version · {draft.routine.short.warmupMinutes} min warm-up, {draft.routine.short.items.map((i) => `${exerciseName(i.exerciseId)} ${planLabel(i)}`).join(', ')}
          </p>
          <button type="button" onClick={use} className={`${primary} mt-4`}>Use this workout</button>
          <button type="button" onClick={() => setDraft(null)} className={`${quiet} mt-1 w-full`}>No thanks</button>
        </section>
      )}
    </>
  )
}
