import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Field, MeasurementField, SelectField, panel, primary } from '@/body/components/measure/fields'
import { History } from '@/body/components/measure/history'
import { SITE_LABELS, decimal, newestFirst, positive } from '@/body/lib/measure'
import { newId, useRecords, useStore } from '@/body/store'
import { TAPE_SITES, type Profile, type Reading, type Rec, type TapeSite } from '@/body/types'
import type { DayKey } from '@/lib/dates'

type Props = { profile: Profile; today: DayKey }

export function TapeLog(props: Props) {
  const [site, setSite] = useState<TapeSite>('neck')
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
  const unit = site === 'weight' ? profile.weightUnit : profile.lengthUnit

  function save(reading: Reading, id: string) {
    store.put('reading', id, reading)
    setStatus(store.error ? '' : `${SITE_LABELS[site]} recorded.`)
    return !store.error
  }

  return (
    <div className="space-y-4">
      <ReadingFields site={site} model={profile.bodyModel} unit={unit} today={today} save={save} />
      <p role="status" className="text-[14px] text-ink-secondary empty:sr-only">{status}</p>
      <History entries={entries} summary={(entry) => `${entry.value} ${entry.unit}`}
        edit={(entry) => <ReadingFields site={site} model={profile.bodyModel} unit={entry.unit} entry={entry} today={today} save={save} />}
        remove={(entry) => {
          store.remove('reading', entry.id)
          setStatus(store.error ? '' : 'Entry deleted.')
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
  save: (reading: Reading, id: string) => boolean
}) {
  const [value, setValue] = useState(entry ? String(entry.value) : '')
  const [date, setDate] = useState(entry?.date ?? today)
  const [unit, setUnit] = useState(preferredUnit)
  const [error, setError] = useState('')
  const pendingId = useRef<string | undefined>(undefined)
  const name = SITE_LABELS[site].toLowerCase()

  function commit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    const number = decimal(value)
    if (!positive(number) || !date || date > today) {
      setError(!positive(number) ? `Enter a number greater than zero for ${name}.` : 'Choose today or an earlier date.')
      return
    }
    if (entry && number === entry.value && date === entry.date) {
      setError('')
      return
    }
    const id = entry?.id ?? (pendingId.current ??= newId())
    if (!save({ site, unit, value: number, date }, id)) {
      setError('This entry could not be saved. Free some space, then try again.')
      return
    }
    setError('')
    if (!entry) {
      pendingId.current = undefined
      setValue('')
    }
  }

  const fields = (
    <>
      <div className={entry ? '' : 'grid grid-cols-2 gap-3'}>
        <Field label="Date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)}
          onBlur={entry ? () => commit() : undefined} />
        {!entry && (
          <SelectField label="Unit" value={unit} onChange={setUnit}>
            {(site === 'weight' ? ['lb', 'kg'] : ['in', 'cm']).map((item) => <option key={item}>{item}</option>)}
          </SelectField>
        )}
      </div>
      <MeasurementField site={site} unit={unit} model={model} value={value} onChange={setValue}
        onBlur={entry ? () => commit() : undefined} />
      {error && <p role="alert" className="text-[14px] text-critical">{error}</p>}
    </>
  )
  return entry ? fields : (
    <form className={`${panel} space-y-3`} onSubmit={commit} noValidate>
      {fields}
      <button type="submit" className={`${primary} w-full sm:w-auto`}>Log {name}</button>
    </form>
  )
}
