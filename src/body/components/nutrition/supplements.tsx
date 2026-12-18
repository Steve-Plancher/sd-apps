import { Plus } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { recentSupplements } from '@/body/lib/nutrition'
import { newId, useRecords, useStore } from '@/body/store'
import type { Supplement } from '@/body/types'
import { SectionLabel } from '@/components/layout/app-shell'
import type { DayKey } from '@/lib/dates'
import { actionClass, cardClass, fieldClass, primaryClass } from './styles'

type Entry = Pick<Supplement, 'name' | 'amount'>

export function Supplements({ day, logDay, onNotice }: { day: DayKey; logDay: () => DayKey; onNotice: (notice: string) => void }) {
  const store = useStore()
  const supplements = useRecords('supplement')
  const recent = useMemo(() => recentSupplements(supplements), [supplements])
  const entries = useMemo(() => supplements.filter(({ date }) => date === day), [day, supplements])
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')

  async function log(entry: Entry) {
    const failed = !await store.put('supplement', newId(), { ...entry, date: logDay() })
    setError(failed ? 'This device couldn’t save the supplement.' : '')
    onNotice(failed ? '' : `${entry.name} added to supplements.`)
    return !failed
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim() || !amount.trim()) {
      setError('Enter a name and amount.')
      return
    }
    if (await log({ name: name.trim(), amount: amount.trim() })) {
      setName('')
      setAmount('')
    }
  }

  return (
    <>
      <SectionLabel>Supplements</SectionLabel>
      <div className={`${cardClass} divide-y divide-border`}>
        <form onSubmit={(event) => void add(event)} className="p-4">
          <div className="grid grid-cols-2 gap-2">
            <label className="min-w-0 text-[14px] font-semibold text-ink">
              Name
              <input value={name} onChange={(event) => setName(event.target.value)} className={`${fieldClass} mt-1`} />
            </label>
            <label className="min-w-0 text-[14px] font-semibold text-ink">
              Amount
              <input value={amount} onChange={(event) => setAmount(event.target.value)} className={`${fieldClass} mt-1`} />
            </label>
          </div>
          {error && <p role="alert" className="mt-2 text-[14px] text-critical">{error}</p>}
          <button type="submit" className={`${primaryClass} mt-3`}>
            <Plus size={17} aria-hidden="true" /> Log supplement
          </button>
        </form>
        {recent.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 px-3 py-2">
            <span className="basis-full px-1 text-[13px] font-semibold text-ink-muted">Add again</span>
            {recent.map((item) => (
              <button
                key={JSON.stringify([item.name, item.amount])}
                type="button"
                className={`${actionClass} min-w-0 border border-border text-left`}
                onClick={() => void log(item)}
                aria-label={`Log ${item.name}, ${item.amount} again`}
              >
                <Plus size={16} className="shrink-0" aria-hidden="true" />
                <span className="wrap-anywhere">{item.name} · {item.amount}</span>
              </button>
            ))}
          </div>
        )}
        {entries.length > 0 ? (
          <ul className="divide-y divide-border">
            {entries.map((entry) => (
              <li key={entry.id} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 px-4 py-2 text-[15px] wrap-anywhere">
                <span className="min-w-0 font-semibold text-ink">{entry.name}</span>
                <span className="min-w-0 text-ink-secondary">{entry.amount}</span>
              </li>
            ))}
          </ul>
        ) : <p className="px-4 py-3 text-[15px] text-ink-muted">No supplements logged for this day.</p>}
      </div>
    </>
  )
}
