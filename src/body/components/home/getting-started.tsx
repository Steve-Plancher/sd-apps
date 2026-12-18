import { Check, ChevronRight } from 'lucide-react'
import { useId, useState, useSyncExternalStore } from 'react'
import { gettingStartedProgress, showGettingStarted } from '@/body/lib/getting-started'
import { bodyHref, bodyHrefTo } from '@/body/router'
import { subscribeToLocalTime, useProfile, useRecords, useStore } from '@/body/store'
import { cn } from '@/lib/utils'

const steps = [
  { key: 'workout', label: 'Do your first workout', help: 'Pick a plan and give it a go.', href: bodyHref.training },
  { key: 'meal', label: 'Log a meal', help: 'Add something you ate.', href: bodyHref.nutrition },
  { key: 'sleep', label: 'Log how you slept', help: 'Note how long you slept and how it felt.', href: bodyHrefTo('body', 'sleep') },
  { key: 'tape', label: 'Measure yourself', help: 'Add a tape measurement.', href: bodyHrefTo('body', 'tape') },
] as const

export function GettingStarted() {
  const { userId } = useStore()
  const completedAt = useProfile()?.completedAt
  const progress = gettingStartedProgress({
    workouts: useRecords('workout'), meals: useRecords('meal'), sleep: useRecords('sleep'), readings: useRecords('reading'),
  })
  const titleId = useId()
  const key = `sdbt:${userId}:started-hidden`
  const [hiddenAt, setHiddenAt] = useState(() => {
    try { return localStorage.getItem(key) } catch { return null }
  })
  const visible = useSyncExternalStore(subscribeToLocalTime,
    () => showGettingStarted(completedAt, hiddenAt, progress, Date.now()))

  if (!visible || !completedAt) return null
  const done = steps.filter(({ key }) => progress[key]).length

  function hide(at: string) {
    setHiddenAt(at)
    try { localStorage.setItem(key, at) } catch { /* The card still hides for this visit. */ }
  }

  return (
    <section aria-labelledby={titleId} className="glass mt-4 rounded-[26px] p-2 split:max-w-[400px]">
      <div className="flex flex-wrap items-center justify-between gap-x-2 px-2">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h2 id={titleId} className="text-[17px] font-semibold tracking-tight text-ink">Getting started</h2>
          <span className="text-[13px] text-ink-secondary tabular-nums" aria-live="polite">{done} of {steps.length}</span>
        </div>
        <button type="button" onClick={() => hide(completedAt)}
          className="min-h-11 min-w-11 rounded-xl px-2 text-[14px] font-semibold text-ink-secondary hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent">Hide</button>
      </div>
      <ul className="divide-y divide-border">
        {steps.map((step) => <Step key={step.key} step={step} done={progress[step.key]} />)}
      </ul>
    </section>
  )
}

function Step({ step, done }: { step: typeof steps[number]; done: boolean }) {
  return (
    <li>
      <a href={step.href} className={cn('flex min-h-14 items-center gap-3 rounded-[18px] px-2 py-1.5 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent',
        done ? 'text-ink-secondary' : 'text-ink')}>
        <span aria-hidden="true" className={cn('flex size-6 shrink-0 items-center justify-center rounded-full border',
          done ? 'border-accent/30 bg-accent/10 text-accent' : 'border-border-strong')}>
          {done && <Check size={15} strokeWidth={2.5} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">{step.label}{done && <span className="sr-only">, done</span>}</span>
          <span className="block text-[13px] text-ink-muted">{step.help}</span>
        </span>
        <ChevronRight size={17} aria-hidden="true" className="shrink-0 text-ink-muted" />
      </a>
    </li>
  )
}
