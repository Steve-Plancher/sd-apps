import { ChevronLeft, Repeat } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PageTitle } from '@/components/layout/stage-shell'
import { Button } from '@/components/ui/button'
import { api, type TaskCompletion } from '@/lib/api'
import { toKey } from '@/lib/dates'
import { href } from '@/lib/router'

const PAGE = 100

/** Read-only record of everything ticked off, newest first. */
export function HistoryView() {
  const [rows, setRows] = useState<TaskCompletion[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [message, setMessage] = useState('')
  const [more, setMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const loading = useRef(false)

  const load = (before?: string) => {
    if (loading.current) return
    loading.current = true
    return api.completions.list(PAGE, before).then(
      (page) => {
        setRows((prev) => (before ? [...prev, ...page] : page))
        setMore(page.length === PAGE)
        setState('ready')
      },
      (err: unknown) => {
        setMessage(err instanceof Error ? err.message : 'Could not load your history')
        setState('error')
      },
    ).finally(() => { loading.current = false })
  }

  useEffect(() => {
    void load()
  }, [])

  const loadMore = async () => {
    if (loading.current) return
    setLoadingMore(true)
    await load(rows.at(-1)?.completed_at)
    setLoadingMore(false)
  }

  // Group by the local day each task was completed.
  const days = new Map<string, TaskCompletion[]>()
  for (const row of rows) {
    const key = toKey(new Date(row.completed_at))
    if (!days.has(key)) days.set(key, [])
    days.get(key)!.push(row)
  }

  return (
    <div className="mx-auto w-full max-w-[26rem] split:mx-0" data-gap="">
      <a href={href.settings} className="-ml-1 mb-2 inline-flex min-h-11 items-center gap-0.5 rounded-xl pr-2 text-[16px] font-semibold text-accent focus-visible:outline-2 focus-visible:outline-accent">
        <ChevronLeft size={22} aria-hidden="true" />
        Settings
      </a>
      <PageTitle title="Completed tasks" subtitle="Everything you’ve ticked off, including repeats." />

      {state === 'loading' && <p className="px-4 text-[15px] text-ink-muted">Loading…</p>}
      {state === 'error' && (
        <p className="glass rounded-[26px] px-4 py-6 text-center text-[15px] text-critical" role="alert">
          {message}
        </p>
      )}

      {state === 'ready' && rows.length === 0 && (
        <p className="glass rounded-[26px] px-4 py-6 text-center text-[15px] text-ink-muted">
          Nothing here yet. Tick a task off and it shows up.
        </p>
      )}

      {[...days.entries()].map(([day, entries]) => (
        <HistoryDay key={day} day={day} entries={entries} />
      ))}

      {more && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Load more"
          aria-busy={loadingMore}
          disabled={loadingMore}
          onClick={loadMore}
          className="w-full bg-surface-1 text-ink"
        >
          {loadingMore ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </div>
  )
}

function dayLabel(key: string) {
  const now = new Date()
  if (key === toKey(now)) return 'Today'
  now.setDate(now.getDate() - 1)
  if (key === toKey(now)) return 'Yesterday'
  return new Date(`${key}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
}

function HistoryDay({ day, entries }: { day: string; entries: TaskCompletion[] }) {
  return (
    <section className="mb-5">
      <h2 className="sticky top-[calc(env(safe-area-inset-top)+4rem)] z-10 mb-2 rounded-xl bg-surface-0 px-4 py-2 text-[15px] font-semibold text-ink-secondary">
        {dayLabel(day)}
      </h2>
      <ul className="glass divide-y divide-border rounded-[26px]">
        {entries.map((row) => (
          <li key={row.id} className="flex min-h-[52px] items-center gap-3 px-4 py-2.5">
            <span className="min-w-0 flex-1 text-[16px] break-words text-ink">{row.title}</span>
            {row.was_recurring && <Repeat size={15} className="shrink-0 text-ink-muted" aria-label="Repeating task" />}
            <span className="shrink-0 text-[14px] text-ink-muted tabular-nums">
              {new Date(row.completed_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
