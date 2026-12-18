import { useState, type ReactNode } from 'react'
import { panel, secondary } from '@/body/components/measure/fields'
import { dateLabel } from '@/body/lib/measure'
import type { DayKey } from '@/lib/dates'

export function History<T extends { id: string; date: DayKey }>({
  entries, summary, edit, remove,
}: {
  entries: readonly T[]
  summary: (entry: T) => string
  edit: (entry: T) => ReactNode
  remove: (entry: T) => Promise<boolean>
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  return (
    <section className={panel}>
      <h2 className="text-[18px] font-bold text-ink">History</h2>
      {!entries.length && <p className="mt-1 text-[15px] text-ink-muted">No entries yet.</p>}
      <ul className="divide-y divide-border">
        {entries.map((entry) => (
          <li key={entry.id} className="py-2 last:pb-0">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words text-base font-semibold text-ink">{summary(entry)}</p>
                <time dateTime={entry.date} className="text-[14px] text-ink-muted">{dateLabel(entry.date)}</time>
              </div>
              <button type="button" aria-expanded={editing === entry.id}
                aria-label={`${editing === entry.id ? 'Close editor for' : 'Edit'} ${summary(entry)} from ${dateLabel(entry.date)}`}
                className={secondary} onClick={() => {
                  setEditing(editing === entry.id ? null : entry.id)
                  setDeleting(null)
                }}>
                {editing === entry.id ? 'Close' : 'Edit'}
              </button>
            </div>
            {editing === entry.id && (
              <div className="my-2 space-y-3 rounded-xl bg-surface-2 p-3">
                {edit(entry)}
                {deleting === entry.id ? (
                  <>
                    <p className="text-[15px] font-semibold text-ink">Delete this entry?</p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={`${secondary} text-critical`} onClick={async () => {
                        if (!await remove(entry)) return
                        setDeleting(null)
                        setEditing(null)
                      }}>Delete entry</button>
                      <button type="button" className={secondary} onClick={() => setDeleting(null)}>Cancel</button>
                    </div>
                  </>
                ) : (
                  <button type="button" className={`${secondary} text-critical`} onClick={() => setDeleting(entry.id)}>
                    Delete…
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
