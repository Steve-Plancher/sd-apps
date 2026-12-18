import { Plus } from 'lucide-react'
import { AnimatePresence, useReducedMotion } from 'motion/react'
import { useState, type FormEvent } from 'react'
import { TaskRow } from '@/brain/today/task-row'
import { Button } from '@/components/ui/button'
import type { Task } from '@/lib/api'
import { today, toKey } from '@/lib/dates'

type Props = {
  tasks: Task[]
  loading?: boolean
  onAdd: (title: string) => void
  onToggle: (task: Task) => void | Promise<void>
  onRemove: (task: Task) => void
}

export function TaskList({ tasks, loading, onAdd, onToggle, onRemove }: Props) {
  const [draft, setDraft] = useState('')
  const [pendingChecks, setPendingChecks] = useState(() => new Map<number, { day: string }>())
  const still = useReducedMotion() === true
  const day = today()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!draft.trim()) return
    onAdd(draft.trim())
    setDraft('')
  }

  async function toggleTask(task: Task) {
    if (task.done) return onToggle(task)
    // Keep the row in place while an optimistic check waits for its server timestamp.
    const check = { day }
    setPendingChecks((checks) => new Map(checks).set(task.id, check))
    try {
      await onToggle(task)
    } finally {
      setPendingChecks((checks) => {
        if (checks.get(task.id) !== check) return checks
        const next = new Map(checks)
        next.delete(task.id)
        return next
      })
    }
  }

  const due: Task[] = []
  const later: Task[] = []
  const undated: Task[] = []
  const done: Task[] = []
  for (const task of tasks) {
    if (task.done) {
      // Leave today's work within reach of Undo. Older completions are in Settings → Completed tasks.
      const completed = task.completed_at ? toKey(new Date(task.completed_at)) : pendingChecks.get(task.id)?.day
      if (completed === day) done.push(task)
    } else if (!task.due_date) undated.push(task)
    else if (task.due_date <= day) due.push(task)
    else later.push(task)
  }
  const groups = [
    { label: 'Overdue and today', tasks: due },
    { label: 'Later', tasks: later },
    { label: 'No date', tasks: undated },
    { label: 'Done today', tasks: done },
  ].filter((group) => group.tasks.length > 0)

  return (
    <div>
      <form onSubmit={submit} className="flex gap-2 border-b border-border p-3">
        <label htmlFor="new-task" className="sr-only">
          New task
        </label>
        <input
          id="new-task"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="What needs doing today?"
          className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-surface-2 px-3.5 text-[16px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
        />
        <Button type="submit" variant="primary" className="h-11 px-4 text-[15px]" disabled={!draft.trim()}>
          <Plus size={17} aria-hidden="true" />
          Add
        </Button>
      </form>

      <ul className="relative empty:hidden">
        <AnimatePresence key={loading ? 'loading' : 'ready'} initial={false} mode={still ? 'sync' : 'popLayout'}>
          {groups.flatMap(({ label, tasks }) => [
            groups.length > 1 && (
              <li key={label} role="presentation" className="px-4 pt-2.5">
                <h3 className="text-[13px] font-semibold text-ink-muted">{label}</h3>
              </li>
            ),
            ...tasks.map((task) => <TaskRow key={task.id} task={task} still={still} onToggle={toggleTask} onRemove={onRemove} />),
          ])}
        </AnimatePresence>
      </ul>
      {groups.length === 0 && (
        <p className="px-4 py-5 text-center text-[15px] text-ink-muted">
          {tasks.length === 0 ? 'Nothing yet. Add your first task above.' : 'All clear. Yesterday’s are in your history.'}
        </p>
      )}
    </div>
  )
}
