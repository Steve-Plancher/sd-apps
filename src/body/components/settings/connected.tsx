import { useEffect, useRef, useState } from 'react'
import { canPush, reminders, sharing, type ReminderSettings, type Share } from '@/body/cloud'
import { card, CheckRow, field, note, primary, quiet } from '@/body/components/settings/ui'
import { exerciseName } from '@/body/lib/training'
import type { Workout } from '@/body/types'

const words = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.')
const DEFAULTS: Omit<ReminderSettings, 'timezone'> = { morning: true, before: true, review: true, tape: true }
const ROWS = [
  ['morning', 'Morning of a gym day'], ['before', 'An hour before'], ['review', 'Sunday review'], ['tape', 'Tape measurements, monthly'],
] as const

function useSettingsAction() {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const running = useRef(false)

  async function run(work: () => Promise<unknown>) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setMessage('')
    try { await work() } catch (error) { setMessage(words(error)) }
    finally { running.current = false; setBusy(false) }
  }

  return { busy, message, setMessage, run }
}

/* These two need Body's server, so Settings shows them only once it is connected. */

export function Reminders() {
  const [settings, setSettings] = useState<ReminderSettings | null>(null)
  const [here, setHere] = useState(false)
  const { busy, message, setMessage, run } = useSettingsAction()
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

  useEffect(() => {
    let gone = false
    void Promise.all([reminders.get(), reminders.onHere()]).then(async ([s, on]) => {
      if (gone) return
      setHere(on)
      const next = { ...(s ?? DEFAULTS), timezone }
      try {
        if (on && s && s.timezone !== timezone) await reminders.save(next)
      } finally {
        if (!gone) setSettings(next)
      }
    }).catch((e) => { if (!gone) setMessage(words(e)) })
    return () => { gone = true }
  }, [timezone, setMessage])

  const save = (next: ReminderSettings) => run(async () => {
    await reminders.save(next)
    setSettings(next)
  })

  return (
    <>
      <div className={`${card} divide-y divide-border`}>
        {canPush() ? (
          <CheckRow label="Send reminders to this device" on={here} disabled={!settings || busy} onChange={(on) => run(async () => {
            if (!on) { await reminders.disable(); setHere(false); return }
            if (!(await reminders.enable())) { setMessage('Notifications are blocked for this app in your device’s settings.'); return }
            setHere(true)
            if (settings) await reminders.save({ ...settings, timezone })
          })} />
        ) : (
          <p className="p-4 text-[15px] text-ink-secondary">On iPhone, add this app to your Home Screen and open it there to get reminders.</p>
        )}
        {here && settings && ROWS.map(([key, label]) => (
          <CheckRow key={key} label={label} on={settings[key]} disabled={busy} onChange={(on) => void save({ ...settings, [key]: on })} />
        ))}
      </div>
      <p className={note}>Gym reminders use the likely days in your setup, and stop once you reach your weekly goal.</p>
      {message && <p role="alert" className={note}>{message}</p>}
    </>
  )
}

export function Sharing({ userId }: { userId: string }) {
  const [shares, setShares] = useState<Share[]>([])
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [mine, setMine] = useState('')
  const [loading, setLoading] = useState(true)
  const { busy, message, setMessage, run } = useSettingsAction()
  const [seen, setSeen] = useState<{ owner: string; list: { id: string; workout: Omit<Workout, 'feel'> }[] } | null>(null)

  const load = () => sharing.list().then(setShares)
  useEffect(() => {
    let gone = false
    void sharing.list().then((result) => { if (!gone) setShares(result) })
      .catch((e) => { if (!gone) setMessage(words(e)) })
      .finally(() => { if (!gone) setLoading(false) })
    return () => { gone = true }
  }, [userId, setMessage])
  const theirs = shares.filter((s) => s.viewer_id === userId)

  return (
    <>
      <div className={`${card} space-y-3 p-4`}>
        <p className="text-[15px] text-ink-secondary">
          Share visits and workouts with someone who has an account here. It works only when you both agree. Body data, food, sleep,
          and reasons are never shared.
        </p>
        {theirs.map((s) => (
          <div key={s.owner_id} className="border-t border-border pt-2">
            <p className="text-[16px] font-semibold text-ink">Sharing with {s.owner_name}</p>
            <div className="flex flex-wrap">
              <button type="button" className={quiet} disabled={busy} onClick={() => run(async () =>
                setSeen(seen?.owner === s.owner_id ? null : { owner: s.owner_id, list: await sharing.workouts(s.owner_id) }))}>
                {seen?.owner === s.owner_id ? 'Hide workouts' : 'See workouts'}
              </button>
              <button type="button" className={quiet} disabled={busy} onClick={() => run(async () => {
                await sharing.stop(s.owner_id)
                setSeen(null)
                setShares((previous) => previous.filter(({ owner_id, viewer_id }) => owner_id !== s.owner_id && viewer_id !== s.owner_id))
              })}>
                Stop sharing
              </button>
            </div>
            {seen?.owner === s.owner_id && (
              <ul className="space-y-2 text-[14px] text-ink-secondary">
                {seen.list.length === 0 && <li>No finished workouts yet.</li>}
                {seen.list.map(({ id, workout: w }) => (
                  <li key={id}>
                    <b className="text-ink">{w.date}</b> {w.name}{w.kind === 'short' ? ' (short)' : ''}:{' '}
                    {(w.sets ?? []).map((x) => `${exerciseName(x.exerciseId)} ${x.weight == null ? '' : `${x.weight} ${x.unit} `}× ${x.reps}`).join(', ') || 'warm-up'}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
        <label className="block text-[15px] font-semibold text-ink">
          Your first name, as they’ll see it
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="given-name" className={`${field} mt-1 font-normal`} />
        </label>
        <button type="button" disabled={busy || loading || !name.trim()} className={primary} onClick={() => run(async () => setMine(await sharing.createCode(name)))}>
          Make a code
        </button>
        {mine && <p role="status" className="text-center text-[15px] text-ink-secondary">Give them this code today: <b className="text-[18px] tracking-wider text-ink">{mine}</b></p>}
        <label className="block text-[15px] font-semibold text-ink">
          Or enter theirs
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={12} autoCapitalize="characters" autoComplete="off" className={`${field} mt-1 font-normal`} />
        </label>
        <button type="button" disabled={busy || loading || !name.trim() || !code.trim()} className={quiet} onClick={() => run(async () => {
          const who = await sharing.accept(code, name)
          setCode('')
          await load()
          setMessage(`You and ${who} now share workouts.`)
        })}>Accept and share</button>
      </div>
      <p role="status" className={message ? note : 'sr-only'}>{message}</p>
    </>
  )
}
