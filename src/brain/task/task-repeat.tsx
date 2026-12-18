import { Repeat } from 'lucide-react'
import { TaskReveal, TaskToggle } from '@/brain/task/task-fields'
import type { Brain } from '@/hooks/use-brain'
import type { Task } from '@/lib/api'
import { today } from '@/lib/dates'
import { formatNext, nextDue, REPEAT_UNITS, repeats, type RepeatUnit } from '@/lib/recurrence'

export function TaskRepeat({ task, updateTask }: { task: Task; updateTask: Brain['updateTask'] }) {
  const repeating = repeats(task)
  const every = task.repeat_every ?? 1
  const unit = task.repeat_unit ?? 'day'
  const nextPreview = repeating ? nextDue(task.due_date ?? today(), task.due_time, every, unit) : null

  return (
    <div className="mt-3 border-t border-border pt-3">
      <h3 className="text-[17px] font-semibold tracking-tight text-ink">Repeat</h3>
      <TaskToggle label="Repeats" icon={Repeat} checked={repeating} onChange={(on) =>
        updateTask(
          task,
          on
            ? {
                repeat_every: 1,
                repeat_unit: 'day',
                // A repeat needs something to count from.
                ...(task.due_date ? {} : { due_date: today() }),
              }
            : { repeat_every: null, repeat_unit: null },
        )
      } />

      <TaskReveal open={repeating}>
        {nextPreview && (
          <div className="pt-1">
            <div className="flex items-center gap-2">
              <span className="text-[16px] text-ink">Every</span>
              <label htmlFor="repeat-every" className="sr-only">Repeat interval</label>
              <input
                id="repeat-every"
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                value={every}
                onChange={(e) => {
                  const n = Math.min(365, Math.max(1, Math.round(Number(e.target.value) || 1)))
                  void updateTask(task, { repeat_every: n })
                }}
                className="h-11 w-20 rounded-xl border border-border bg-surface-2 px-3 text-center text-[16px] font-semibold text-ink tabular-nums focus:border-accent focus:outline-none"
              />
              <label htmlFor="repeat-unit" className="sr-only">Repeat unit</label>
              <select
                id="repeat-unit"
                value={unit}
                onChange={(e) => {
                  const unit = e.target.value as RepeatUnit
                  // An hourly repeat needs a time of day to count from.
                  const needsTime = unit === 'hour' && !task.due_time
                  const now = new Date()
                  void updateTask(task, {
                    repeat_unit: unit,
                    ...(needsTime
                      ? { due_time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00` }
                      : {}),
                  })
                }}
                className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-surface-2 px-3 text-[16px] font-semibold text-ink focus:border-accent focus:outline-none"
              >
                {REPEAT_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>{every === 1 ? u.one : u.many}</option>
                ))}
              </select>
            </div>
            <p className="mt-2 text-[13px] text-ink-muted">
              Ticking it off moves it to {formatNext(nextPreview)} — it never sits here ticked.
            </p>
          </div>
        )}
      </TaskReveal>
    </div>
  )
}
