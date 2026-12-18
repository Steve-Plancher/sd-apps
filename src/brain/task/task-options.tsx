import { Flag, StickyNote } from 'lucide-react'
import { TaskReveal, TaskToggle } from '@/brain/task/task-fields'
import { Segmented } from '@/components/ui/segmented'
import type { Brain } from '@/hooks/use-brain'
import type { Task } from '@/lib/api'
import { PRIORITIES, priorityTone } from '@/lib/tasks'
import { cn } from '@/lib/utils'

export const NOTE_LIMIT = 150

export function TaskOptions({ task, brain, note, noteOpen, onNoteChange, onNoteOpen, onNoteBlur }: {
  task: Task
  brain: Brain
  note: string
  noteOpen: boolean
  onNoteChange: (note: string) => void
  onNoteOpen: (open: boolean) => void
  onNoteBlur: () => void
}) {
  const priorities = PRIORITIES.map((p) => ({
    ...p,
    icon: p.value !== 'none' && (
      <Flag size={14} aria-hidden="true" className={cn('shrink-0',
        task.priority === p.value && 'fill-current',
        task.priority === p.value && p.value !== 'low' && priorityTone[p.value])} />
    ),
  }))

  function changeNoteOpen(open: boolean) {
    if (open) {
      onNoteOpen(true)
      return
    }
    // Closing clears the note, with a way back.
    const previous = task.notes
    onNoteOpen(false)
    onNoteChange('')
    void brain.updateTask(task, { notes: '' })
    if (previous) {
      brain.showToast('Note removed', () => {
        onNoteChange(previous)
        onNoteOpen(true)
        void brain.updateTask(task, { notes: previous })
        brain.dismissToast()
      })
    }
  }

  return (
    <section className="glass mt-3 rounded-[26px] p-4">
      <h2 className="mb-2 text-[17px] font-semibold tracking-tight text-ink">Priority</h2>
      <Segmented kind="radios" label="Priority" value={task.priority} options={priorities}
        onChange={(priority) => brain.updateTask(task, { priority })}
        className="flex-wrap [&>button]:px-1 [&>button]:text-[14px] [&>button[aria-checked=true]]:text-ink [&>button[aria-checked=true]>[aria-hidden=true]]:bg-surface-1" />

      <div className="mt-3 border-t border-border pt-3">
        <h2 className="text-[17px] font-semibold tracking-tight text-ink">Note</h2>
        <TaskToggle label="Add a note" icon={StickyNote} checked={noteOpen} onChange={changeNoteOpen} />
        <TaskReveal open={noteOpen}>
          <div className="pt-1">
            <label htmlFor="task-note" className="sr-only">Note</label>
            <textarea
              id="task-note"
              value={note}
              maxLength={NOTE_LIMIT}
              rows={3}
              placeholder="Anything worth remembering about this task…"
              onChange={(e) => onNoteChange(e.target.value.slice(0, NOTE_LIMIT))}
              onBlur={onNoteBlur}
              className="block w-full resize-none rounded-xl border border-border bg-surface-2 px-3.5 py-2.5 text-[16px] leading-snug text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
            <p className={cn('mt-1 text-right text-[13px] tabular-nums', note.length >= NOTE_LIMIT ? 'text-warning' : 'text-ink-muted')}>
              {note.length}/{NOTE_LIMIT}
            </p>
          </div>
        </TaskReveal>
      </div>
    </section>
  )
}
