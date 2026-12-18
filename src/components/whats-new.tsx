import { ShieldCheck, Sparkles, Wrench } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { CardIn } from '@/components/motion'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { useWhatsNew } from '@/hooks/use-whats-new'
import type { News, UpdateApp, UpdateType } from '@/lib/updates'
import { releaseUrl, UPDATES } from '@/lib/version'

const NAMES: Record<UpdateApp, string> = { brain: 'SDSB', body: 'SDBT' }
const LABELS = {
  security: { text: 'Security update', icon: ShieldCheck },
  features: { text: 'New features', icon: Sparkles },
  fixes: { text: 'Fixes', icon: Wrench },
} as const
const MOST = 4

const day = (date: string) =>
  new Date(`${date}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

/** The card that says what an update changed, once, the next time the app opens. */
export function WhatsNew({ app, who = 'ready' }: { app: UpdateApp; who?: 'wait' | 'new' | 'ready' }) {
  const { news, dismiss } = useWhatsNew(app, who)
  const [all, setAll] = useState(false)
  return (
    <>
      {news && <NewsCard app={app} news={news} onClose={dismiss} onAll={() => { dismiss(); setAll(true) }} />}
      {all && <AllUpdates app={app} onClose={() => setAll(false)} />}
    </>
  )
}

function NewsCard({ app, news, onClose, onAll }: { app: UpdateApp; news: News; onClose: () => void; onAll: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const done = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    done.current?.focus({ preventScroll: true })
    return () => dialog?.close()
  }, [])
  const more = news.lines.length - MOST
  return (
    <CardIn ref={ref} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose() }}
      className="m-auto max-h-[86dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-[32px] glass-thick p-6 text-ink backdrop:bg-[color-mix(in_srgb,var(--backdrop)_calc(var(--dim,0.62)*100%),transparent)]">
      <Labels types={news.types} />
      <h2 id={titleId} className="mt-4 text-[28px] leading-tight font-light tracking-[-0.04em]">What’s new in {NAMES[app]}</h2>
      <p className="mt-1 text-[13px] text-ink-muted tabular-nums">Version {news.version} · {day(news.date)}</p>
      <Lines lines={news.lines.slice(0, MOST)} className="mt-4 text-[16px]" />
      {more > 0 && <p className="mt-3 text-[14px] text-ink-muted">And {more} more.</p>}
      <div className="mt-6 grid gap-1">
        <Button ref={done} type="button" variant="primary" onClick={onClose}>Got it</Button>
        <Button type="button" onClick={onAll}>See all updates</Button>
      </div>
    </CardIn>
  )
}

/** Every version that changed this app, small fixes included. */
export function AllUpdates({ app, onClose }: { app: UpdateApp; onClose: () => void }) {
  return (
    <Sheet title={`${NAMES[app]} updates`} onClose={onClose}>
      <ol className="divide-y divide-border">
        {UPDATES.filter((u) => u[app].length).map((u) => (
          <li key={u.version} className="py-4 first:pt-1">
            <h3 className="text-[17px] font-semibold tabular-nums">Version {u.version}</h3>
            <p className="mb-2 text-[13px] text-ink-muted">{day(u.date)}</p>
            <Labels types={u.types} />
            <Lines lines={u[app]} className="mt-3 text-[15px]" />
          </li>
        ))}
      </ol>
      <a href={releaseUrl} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center text-[14px] font-semibold text-accent">
        See this version on GitHub
      </a>
    </Sheet>
  )
}

function Labels({ types }: { types: UpdateType[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {types.map((type) => {
        const { text, icon: Icon } = LABELS[type]
        return (
          <li key={type} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[13px] font-semibold text-ink">
            <Icon size={15} className="text-accent" aria-hidden="true" /> {text}
          </li>
        )
      })}
    </ul>
  )
}

function Lines({ lines, className }: { lines: string[]; className: string }) {
  return (
    <ul className={`grid gap-2.5 leading-snug text-ink-secondary ${className}`}>
      {lines.map((line) => (
        <li key={line} className="flex gap-3">
          <span aria-hidden="true" className="mt-[0.5em] size-1.5 shrink-0 rounded-full bg-accent" />
          <span className="min-w-0">{line}</span>
        </li>
      ))}
    </ul>
  )
}
