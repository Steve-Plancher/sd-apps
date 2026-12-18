import { Check } from 'lucide-react'
import type { Settings } from '@/hooks/use-settings'
import { REMINDER_OFFSETS, type ReminderOffset } from '@/lib/api'

const OFFSET_LABELS: Record<ReminderOffset, string> = {
  30: '30 minutes before',
  60: '1 hour before',
  180: '3 hours before',
  1440: '1 day before',
  2880: '2 days before',
  7200: '5 days before',
}

export function TaskReminders({ settings: { settings, save, error } }: { settings: Settings }) {
  const offsets = settings.reminder_offsets

  function toggle(offset: ReminderOffset) {
    const next = offsets.includes(offset)
      ? offsets.filter((o) => o !== offset)
      : [...offsets, offset].sort((a, b) => a - b)
    void save({ reminder_offsets: next })
  }

  return (
    <>
      <div className="glass rounded-[26px]">
        <ul className="divide-y divide-border">
          {REMINDER_OFFSETS.map((offset) => {
            const on = offsets.includes(offset)
            return (
              <li key={offset}>
                <label className="flex min-h-[52px] cursor-pointer items-center gap-3 px-4">
                  <span className="flex-1 text-[16px] text-ink">{OFFSET_LABELS[offset]}</span>
                  <input type="checkbox" checked={on} onChange={() => toggle(offset)} className="peer sr-only" />
                  <span aria-hidden="true"
                    className="flex size-[26px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-border-strong text-accent-ink peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/60">
                    {on && <Check size={15} strokeWidth={3} />}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
        <div className="flex min-h-[52px] items-center gap-3 border-t border-border px-4">
          <label htmlFor="default-time" className="flex-1 text-[16px] leading-tight text-ink">
            Tasks with no time are due at
          </label>
          <input
            id="default-time"
            type="time"
            value={settings.default_due_time.slice(0, 5)}
            onChange={(e) => e.target.value && void save({ default_due_time: `${e.target.value}:00` })}
            className="h-11 min-w-0 max-w-[48%] rounded-xl bg-surface-2 px-2.5 text-[16px] font-semibold text-ink tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          />
        </div>
      </div>
      <p className="mt-2 px-4 text-[13px] text-ink-muted">
        For open tasks with a due date. Tick as many as you like — each one sends its own reminder.
      </p>
      {error && (
        <p className="mt-2 px-4 text-[13px] text-critical" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
