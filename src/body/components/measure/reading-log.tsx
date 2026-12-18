import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Field, MeasurementField, SelectField, panel, primary } from '@/body/components/measure/fields'
import { History } from '@/body/components/measure/history'
import { SITE_LABELS, decimal, newestFirst, positive, validDay } from '@/body/lib/measure'
import { dayKey } from '@/body/lib/week'
import { useCue, type Cue } from '@/body/stage'
import { newId, useRecords, useStore } from '@/body/store'
import { TAPE_SITES, type Profile, type Reading, type Rec, type TapeSite } from '@/body/types'
import type { DayKey } from '@/lib/dates'

type Props = { profile: Profile; today: DayKey }

export function TapeLog(props: Props) {
  const [site, setSite] = useState<TapeSite>('neck')
  useCue(useMemo<Cue>(() => ({ focus: site, rings: [{ site, trend: 'same' }], label: `3D body with a ring where to measure: ${SITE_LABELS[site].toLowerCase()}.` }), [site]))
  return (
    <div className="space-y-4">
      <section className={panel}>
        <SelectField label="Measurement site" value={site} onChange={setSite}>
          {TAPE_SITES.map((item) => <option key={item} value={item}>{SITE_LABELS[item]}</option>)}
        </SelectField>
      </section>
      <ReadingLog key={site} site={site} {...props} />
    </div>
  )
}

export function ReadingLog({ profile, today, site }: Props & { site: Reading['site'] }) {
  const store = useStore()
  const readings = useRecords('reading')
  const entries = useMemo(() => newestFirst(readings.filter((entry) => entry.site === site)), [readings, site])
  const [status, setStatus] = useState('')
  const unit = site === 'weight' ? profile.weightUnit ?? 'lb' : profile.lengthUnit ?? 'in'

  async function save(reading: Reading, id: string) {
    const saved = await store.put('reading', id, reading)
    setStatus(saved ? `${SITE_LABELS[site]} recorded.` : '')
    return saved
  }

  return (
    <div className="space-y-4">
      <ReadingFields site={site} model={profile.bodyModel} unit={unit} today={today} save={save} />
      <p role="status" className="text-[14px] text-ink-secondary empty:sr-only">{status}</p>
      <History entries={entries} summary={(entry) => `${entry.value} ${entry.unit}`}
        edit={(entry) => <ReadingFields site={site} model={profile.bodyModel} unit={entry.unit} entry={entry} today={today} save={save} />}
        remove={async (entry) => {
          const removed = await store.remove('reading', entry.id)
          setStatus(removed ? 'Entry deleted.' : '')
          return removed
        }} />
    </div>
  )
}

function ReadingFields({ site, model, unit: preferredUnit, entry, today, save }: {
  site: Reading['site']
  model: Profile['bodyModel']
  unit: Reading['unit']
  entry?: Rec<'reading'>
  today: DayKey
  save: (reading: Reading, id: string) => Promise<boolean>
}) {
  const [editedValue, setValue] = useState<string | null>(null)
  const [editedDate, setDate] = useState<DayKey | null>(null)
  const [editedUnit, setUnit] = useState<Reading['unit'] | null>(null)
  const [error, setError] = useState('')
  const pendingId = useRef<string | undefined>(undefined)
  const name = SITE_LABELS[site].toLowerCase()
  const value = editedValue ?? String(entry?.value ?? '')
  const date = editedDate ?? entry?.date ?? today
  const unit = editedUnit ?? preferredUnit

  async function commit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    const currentDay = dayKey()
    const logDate = editedDate ?? entry?.date ?? currentDay
    const number = decimal(value)
    if (!positive(number) || !validDay(logDate) || logDate > currentDay) {
      setError(!positive(number) ? `Enter a number greater than zero for ${name}.` : 'Choose today or an earlier date.')
      return
    }
    if (entry && number === entry.value && logDate === entry.date) {
      setError('')
      return
    }
    const id = entry?.id ?? (pendingId.current ??= newId())
    if (!await save({ site, unit, value: number, date: logDate }, id)) {
      setError('This entry could not be saved. Free some space, then try again.')
      return
    }
    setError('')
    pendingId.current = undefined
    setValue(null)
    if (entry) setDate(null)
  }

  const fields = (
    <>
      <div className={entry ? '' : 'grid grid-cols-2 gap-3'}>
        <Field label="Date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)}
          onBlur={entry ? () => void commit() : undefined} />
        {!entry && (
          <SelectField label="Unit" value={unit} onChange={setUnit}>
            {(site === 'weight' ? ['lb', 'kg'] : ['in', 'cm']).map((item) => <option key={item}>{item}</option>)}
          </SelectField>
        )}
      </div>
      <MeasurementField site={site} unit={unit} model={model} value={value} onChange={setValue}
        onBlur={entry ? () => void commit() : undefined} />
      {error && <p role="alert" className="text-[14px] text-critical">{error}</p>}
    </>
  )
  return entry ? fields : (
    <form className={`${panel} space-y-3`} onSubmit={(event) => void commit(event)} noValidate>
      {fields}
      <button type="submit" className={`${primary} w-full split:w-auto`}>Log {name}</button>
    </form>
  )
}
