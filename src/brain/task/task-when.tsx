import { CalendarDays, Clock, X } from 'lucide-react'
import { TaskReveal } from '@/brain/task/task-fields'
import { TaskRepeat } from '@/brain/task/task-repeat'
import type { Brain } from '@/hooks/use-brain'
import type { Task } from '@/lib/api'
import { describeDue, formatTime, quickDates } from '@/lib/tasks'
import { cn } from '@/lib/utils'

const pill = 'flex min-h-11 items-center justify-center rounded-full border px-3 text-[14px] font-semibold motion-safe:transition-colors'
const quietPill = 'border-border bg-surface-2 text-ink hover:border-accent'
const picker = 'absolute inset-0 h-full w-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full [&::-webkit-calendar-picker-indicator]:cursor-pointer'

type Props = { task: Task; updateTask: Brain['updateTask'] }

export function TaskWhen({ task, updateTask }: Props) {
  const due = describeDue(task.due_date, task.due_time, task.done)

  return (
    <section className="glass rounded-[26px] p-4">
      <h2 className="text-[17px] font-semibold tracking-tight text-ink">When</h2>
      <h3 className="sr-only">Due date</h3>
      <div className="mt-1 flex min-h-11 items-center gap-2.5">
        <CalendarDays size={20} className={cn('shrink-0', due?.overdue ? 'text-critical' : 'text-accent')} aria-hidden="true" />
        <p className={cn('min-w-0 flex-1 text-[25px] leading-tight font-semibold tracking-tight', due?.overdue ? 'text-critical' : 'text-ink')}>
          {due ? due.label : 'No due date'}
        </p>
        {task.due_date && (
          <button type="button" onClick={() => updateTask(task, { due_date: null, due_time: null })}
            className="-mr-2 flex h-11 items-center gap-1 rounded-full px-3 text-[14px] font-semibold text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">
            <X size={15} aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        {quickDates().map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => updateTask(task, { due_date: q.value })}
            aria-pressed={task.due_date === q.value}
            className={cn(pill, 'focus-visible:outline-2 focus-visible:outline-accent', task.due_date === q.value
              ? 'border-accent bg-accent text-accent-ink'
              : quietPill)}
          >
            {q.label}
          </button>
        ))}
        <label className={cn(pill, quietPill, 'relative cursor-pointer focus-within:outline-2 focus-within:outline-accent')}>
          Pick a date…
          {/* The native picker sits invisibly over the pill. */}
          <input
            type="date"
            value={task.due_date ?? ''}
            onChange={(e) => updateTask(task, e.target.value ? { due_date: e.target.value } : { due_date: null, due_time: null })}
            aria-label="Pick a due date"
            className={picker}
          />
        </label>
      </div>

      <TaskReveal open={!!task.due_date}>
        <DueTime task={task} updateTask={updateTask} />
      </TaskReveal>

      <TaskRepeat task={task} updateTask={updateTask} />
    </section>
  )
}

function DueTime({ task, updateTask }: Props) {
  return (
    <div className="pt-3">
      <div className="flex items-center gap-2.5 border-t border-border py-2">
        <Clock size={20} className="shrink-0 text-accent" aria-hidden="true" />
        <label htmlFor="due-time" className="min-w-0 flex-1 text-[16px] font-semibold text-ink">
          {task.due_time ? formatTime(task.due_time) : 'Any time that day'}
        </label>
        <span className={cn(pill, quietPill, 'relative shrink-0 focus-within:outline-2 focus-within:outline-accent')}>
          {task.due_time ? 'Change' : 'Add a time'}
          <input
            id="due-time"
            type="time"
            value={task.due_time?.slice(0, 5) ?? ''}
            onChange={(e) => updateTask(task, { due_time: e.target.value ? `${e.target.value}:00` : null })}
            className={picker}
          />
        </span>
        {task.due_time && (
          <button type="button" onClick={() => updateTask(task, { due_time: null })} aria-label="Remove the time"
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
