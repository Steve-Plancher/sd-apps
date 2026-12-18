import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Field, SelectField, panel, primary } from '@/body/components/measure/fields'
import { History } from '@/body/components/measure/history'
import { dateLabel, decimal, newestFirst, validDay } from '@/body/lib/measure'
import { addDays, dayKey } from '@/body/lib/week'
import { newId, useRecords, useStore } from '@/body/store'
import type { Rec, Sleep } from '@/body/types'
import type { DayKey } from '@/lib/dates'

export function SleepLog({ today }: { today: DayKey }) {
  const store = useStore()
  const logs = useRecords('sleep')
  const entries = useMemo(() => newestFirst(logs), [logs])
  const [status, setStatus] = useState('')
  const lastNight = addDays(today, -1)

  async function save(record: Sleep, proposedId: string, isEdit: boolean) {
    const current = store.all('sleep')
    const existing = newestFirst(current.filter((entry) => entry.date === record.date && entry.id !== proposedId))[0]
    if (isEdit && existing && existing.date !== current.find((entry) => entry.id === proposedId)?.date) {
      return 'There’s a sleep entry for that night already. Edit it from history.'
    }
    const saved = await store.put('sleep', isEdit ? proposedId : existing?.id ?? proposedId, record)
    if (!saved) return 'This entry could not be saved. Free some space, then try again.'
    setStatus(`Sleep from ${dateLabel(record.date)} recorded.`)
    return ''
  }

  return (
    <div className="space-y-4">
      <SleepFields lastNight={lastNight} save={save} />
      <p role="status" className="text-[14px] text-ink-secondary empty:sr-only">{status}</p>
      <History entries={entries} summary={(entry) => `${entry.hours} h · ${entry.quality}/5`}
        edit={(entry) => <SleepFields entry={entry} lastNight={lastNight} save={save} />}
        remove={async (entry) => {
          const removed = await store.remove('sleep', entry.id)
          setStatus(removed ? 'Entry deleted.' : '')
          return removed
        }} />
    </div>
  )
}

function SleepFields({ entry, lastNight, save }: {
  entry?: Rec<'sleep'>
  lastNight: DayKey
  save: (record: Sleep, id: string, isEdit: boolean) => Promise<string>
}) {
  const [editedHours, setHours] = useState<string | null>(null)
  const [editedQuality, setQuality] = useState<string | null>(null)
  const [editedDate, setDate] = useState<DayKey | null>(null)
  const [error, setError] = useState('')
  const id = useRef<string | undefined>(entry?.id)
  const hours = editedHours ?? String(entry?.hours ?? '')
  const quality = editedQuality ?? String(entry?.quality ?? '')
  const date = editedDate ?? entry?.date ?? lastNight

  async function commit(nextQuality = quality) {
    const currentNight = addDays(dayKey(), -1)
    const logDate = editedDate ?? entry?.date ?? currentNight
    const value = decimal(hours)
    if (!Number.isFinite(value) || value < 0 || value > 24) {
      setError('Enter a number from 0 to 24 for hours slept.')
      return
    }
    if (!/^[1-5]$/.test(nextQuality)) {
      setError('Choose how you slept.')
      return
    }
    if (!validDay(logDate) || (logDate > currentNight && logDate !== entry?.date)) {
      setError('Choose last night or an earlier night.')
      return
    }
    const score = Number(nextQuality) as Sleep['quality']
    if (entry && value === entry.hours && score === entry.quality && logDate === entry.date) {
      setError('')
      return
    }
    const issue = await save({ hours: value, quality: score, date: logDate }, id.current ??= newId(), Boolean(entry))
    setError(issue)
    if (!issue) {
      if (!entry) id.current = undefined
      setHours(null)
      setQuality(null)
      if (entry) setDate(null)
    }
  }

  const fields = (
    <>
      <Field label="Night of" type="date" value={date} max={entry && entry.date > lastNight ? entry.date : lastNight}
        onChange={(e) => setDate(e.target.value)} onBlur={entry ? () => void commit() : undefined} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Hours slept" inputMode="decimal" value={hours}
          onChange={(e) => setHours(e.target.value)} onBlur={entry ? () => void commit() : undefined} />
        <SelectField label="Sleep quality" value={quality} onChange={(value) => {
          setQuality(value)
          if (entry) void commit(value)
        }}>
          <option value="" disabled>Choose 1–5</option>
          <option value="1">1 · Very poor</option>
          <option value="2">2 · Poor</option>
          <option value="3">3 · Okay</option>
          <option value="4">4 · Good</option>
          <option value="5">5 · Very good</option>
        </SelectField>
      </div>
      {error && <p role="alert" className="text-[14px] text-critical">{error}</p>}
    </>
  )

  function log(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void commit()
  }
  return entry ? fields : (
    <form className={`${panel} space-y-3`} onSubmit={log} noValidate>
      {fields}
      <button type="submit" className={`${primary} w-full split:w-auto`}>Log sleep</button>
    </form>
  )
}
