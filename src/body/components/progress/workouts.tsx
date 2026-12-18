import { ChevronRight, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { EXERCISE_BY_ID } from '@/body/data/exercises'
import { formatDay, history, parseSetNumber, sampleCount, validRange, workoutDateIsValid, type DateRange } from '@/body/lib/progress'
import { bodyHref, bodyHrefTo } from '@/body/router'
import { useStore } from '@/body/store'
import type { LoggedSet, Rec, Workout } from '@/body/types'
import { PageTitle } from '@/components/layout/app-shell'
import type { DayKey } from '@/lib/dates'
import { BackLink, button, input, panel, RangeFields } from './ui'

const FEEL = { good: 'Good', ok: 'Okay', rough: 'Rough' }

export function WorkoutHistory({ workouts, range, setRange, today }: {
  workouts: Rec<'workout'>[]; range: DateRange; setRange: (range: DateRange) => void; today: DayKey
}) {
  const valid = validRange(range) && range.from <= today && range.through <= today
  const matches = valid ? history(workouts, { ...range, through: range.through || today }) : []
  return <>
    <BackLink />
    <PageTitle title="Workout history" />
    <div className={`${panel} p-4`}><RangeFields range={range} onChange={setRange} today={today} /></div>
    <p role="status" className="px-1 py-3 text-[14px] text-ink-secondary">
      {!valid ? 'Choose dates in order, up to today.' : matches.length ? sampleCount(matches.length, 'finished workout') : 'No finished workouts in this date range.'}
    </p>
    {matches.length > 0 && <ul className={`${panel} divide-y divide-border overflow-hidden`}>
      {matches.map((w) => <li key={w.id}>
        <a href={`${bodyHref.progress}/workout:${encodeURIComponent(w.id)}`}
          className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
          <span className="min-w-0">
            <span className="block font-bold break-words text-ink">{w.name}</span>
            <span className="mt-0.5 block text-[14px] text-ink-secondary">{formatDay(w.date)} · {w.kind === 'full' ? 'Full' : 'Short'} · {sampleCount(w.sets.length, 'set')}{w.feel && ` · ${FEEL[w.feel]}`}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-ink-muted" />
        </a>
      </li>)}
    </ul>}
  </>
}

export function WorkoutDetail({ workout, today }: { workout: Rec<'workout'> | undefined; today: DayKey }) {
  const store = useStore()
  const [announcement, setAnnouncement] = useState('')
  const [draftDate, setDraftDate] = useState<string | null>(null)
  const [dateError, setDateError] = useState('')
  const dateErrorId = useId()
  if (!workout?.finishedAt) return <><BackLink workouts /><PageTitle title="Workout" /><p className={`${panel} p-4 text-ink-secondary`}>This workout is no longer in your history.</p></>
  const id = workout.id

  async function save(change: (current: Workout) => Workout | null, label: string): Promise<boolean> {
    const saved = await store.update('workout', id, (current) => current?.finishedAt ? change(current) : null)
    setAnnouncement(saved ? `${label} saved.` : 'The change could not be saved on this device.')
    return saved
  }

  function updateSet(setId: string, change: Partial<LoggedSet>, label: string, setNumber: number) {
    return save((current) => current.sets.some((set) => set.id === setId)
      ? { ...current, sets: current.sets.map((set) => set.id === setId ? { ...set, ...change } : set) }
      : null, `Set ${setNumber} ${label}`)
  }

  async function saveDate() {
    if (draftDate === null) return
    if (!workoutDateIsValid(draftDate, today)) {
      setDateError('Enter a workout date on or before today.')
      return
    }
    if (draftDate === workout?.date || await save((current) => ({ ...current, date: draftDate }), 'Date')) setDraftDate(null)
  }

  async function remove() {
    if (!window.confirm('Delete this workout and its logged sets?')) return
    if (await store.remove('workout', id)) window.location.hash = bodyHrefTo('progress', 'workouts')
    else if (store.error) setAnnouncement('The workout could not be deleted from this device.')
  }

  return <>
    <BackLink workouts />
    <div className="wrap-anywhere"><PageTitle title={workout.name} /></div>
    <p className="mb-3 text-[14px] text-ink-secondary">Changes save when you leave a field.</p>
    <div className={`${panel} grid gap-3 p-4 sm:grid-cols-3`}>
      <label className="grid min-w-0 content-start gap-1 text-[14px] font-semibold text-ink-secondary">Workout date
        <input type="date" max={today} value={draftDate ?? workout.date} className={input} onBlur={() => void saveDate()}
          onChange={(e) => { setDraftDate(e.target.value); setDateError('') }} aria-invalid={!!dateError} aria-describedby={dateError ? dateErrorId : undefined}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        <span id={dateErrorId} role="status">{dateError}</span>
      </label>
      <label className="grid content-start gap-1 text-[14px] font-semibold text-ink-secondary">Visit type
        <select className={input} value={workout.kind} onChange={(e) => {
          const kind = e.target.value as Workout['kind']
          void save((current) => ({ ...current, kind }), 'Visit type')
        }}><option value="full">Full</option><option value="short">Short</option></select>
      </label>
      <label className="grid content-start gap-1 text-[14px] font-semibold text-ink-secondary">How it felt
        <select className={input} value={workout.feel ?? ''} onChange={(e) => {
          const feel = (e.target.value || null) as Workout['feel']
          void save((current) => ({ ...current, feel }), 'Workout feel')
        }}><option value="">Unrecorded</option>{Object.entries(FEEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      </label>
    </div>
    <h2 className="mt-5 mb-2 text-[18px] font-bold text-ink">Logged sets</h2>
    {workout.sets.length === 0 && <p className={`${panel} p-4 text-ink-secondary`}>No sets logged for this visit.</p>}
    <div className="space-y-3">
      {workout.sets.map((set, i) => <fieldset key={set.id} className={`${panel} p-4`}>
        <legend className="max-w-full px-1 text-[15px] font-bold break-words text-ink">{EXERCISE_BY_ID[set.exerciseId]?.name ?? set.exerciseId} · Set {i + 1}</legend>
        <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-4">
          <NumberField kind="weight" label="Weight" value={set.weight} save={(weight) => updateSet(set.id, { weight }, 'weight', i + 1)} />
          <label className="grid gap-1 text-[14px] font-semibold text-ink-secondary">Weight unit
            <select value={set.unit} className={input} onChange={(e) => void updateSet(set.id, { unit: e.target.value as LoggedSet['unit'] }, 'weight unit', i + 1)}>
              <option value="lb">lb</option><option value="kg">kg</option>
            </select>
          </label>
          <NumberField kind="reps" label="Reps" value={set.reps} save={async (reps) => reps != null && await updateSet(set.id, { reps }, 'reps', i + 1)} />
          <NumberField kind="repsLeft" label="Reps left" value={set.repsLeft} save={(repsLeft) => updateSet(set.id, { repsLeft }, 'reps left', i + 1)} />
        </div>
      </fieldset>)}
    </div>
    <p role="status" className="sr-only">{announcement}</p>
    <button type="button" className={`${button} mt-5 text-critical`} onClick={() => void remove()}>
      <Trash2 size={17} aria-hidden="true" /> Delete workout
    </button>
  </>
}

function NumberField({ kind, label, value, save }: {
  kind: 'weight' | 'reps' | 'repsLeft'; label: string; value: number | null; save: (value: number | null) => Promise<boolean>
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState('')
  const errorId = useId()
  return <label className="grid min-w-0 gap-1 text-[14px] font-semibold text-ink-secondary">{label}
    <input className={input} inputMode={kind === 'weight' ? 'decimal' : 'numeric'} value={draft ?? value ?? ''}
      onChange={(e) => { setDraft(e.target.value); setError('') }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
      aria-invalid={!!error} aria-describedby={error ? errorId : undefined}
      onBlur={async () => {
        if (draft === null) return
        const parsed = parseSetNumber(draft, kind)
        if (parsed === undefined) setError(kind === 'repsLeft' ? 'Enter 0–5 or leave blank.' : kind === 'reps' ? 'Enter a whole number.' : 'Enter a weight or leave blank.')
        else if (parsed === value || await save(parsed)) setDraft(null)
      }} />
    <span id={errorId} role="status">{error}</span>
  </label>
}
