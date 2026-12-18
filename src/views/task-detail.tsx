import { ChevronLeft } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TaskDelete } from '@/brain/task/task-delete'
import { NOTE_LIMIT, TaskOptions } from '@/brain/task/task-options'
import { TaskTitle } from '@/brain/task/task-title'
import { TaskWhen } from '@/brain/task/task-when'
import type { Brain } from '@/hooks/use-brain'
import { href } from '@/lib/router'
import { useRoom } from '@/lib/room'

export function TaskDetailView({ brain, taskId }: { brain: Brain; taskId: number }) {
  useRoom('behind')
  const task = brain.tasks.find((t) => t.id === taskId)
  const [title, setTitle] = useState(task?.title ?? '')
  const [note, setNote] = useState(task?.notes ?? '')
  const [noteOpen, setNoteOpen] = useState(!!task?.notes)
  const [loadedId, setLoadedId] = useState(task?.id)

  // Pick up deep links when the list loads. Saves for the same task leave the draft alone.
  if (task?.id !== loadedId) {
    setLoadedId(task?.id)
    if (task) {
      setTitle(task.title)
      setNote(task.notes)
      setNoteOpen(!!task.notes)
    }
  }

  // A swipe back may leave before the field blurs.
  const latest = useRef({ task, title, note, brain })
  useLayoutEffect(() => {
    latest.current = { task, title, note, brain }
  }, [task, title, note, brain])
  useEffect(() => {
    const timer = window.setTimeout(flushEdits, 700)
    return () => window.clearTimeout(timer)
  }, [title, note])
  useEffect(() => () => flushEdits(), [])

  function flushEdits() {
    const { task: t, title: typed, note: noted, brain: b } = latest.current
    if (!t) return
    const patch: { title?: string; notes?: string } = {}
    const nextTitle = typed.trim()
    if (nextTitle && nextTitle !== t.title) patch.title = nextTitle
    const nextNote = noted.slice(0, NOTE_LIMIT)
    if (nextNote !== t.notes) patch.notes = nextNote
    if (Object.keys(patch).length) void b.updateTask(t, patch)
  }

  function saveTitle() {
    if (task && !title.trim()) setTitle(task.title)
    else flushEdits()
  }

  return (
    <div data-gap="" className="mx-auto max-w-[26rem] [overflow-anchor:none] split:mx-0">
      <a href={href.today}
        className="-ml-1 mb-1 inline-flex h-11 items-center gap-0.5 rounded-full pr-3 text-[16px] font-semibold text-accent focus-visible:outline-2 focus-visible:outline-accent">
        <ChevronLeft size={22} aria-hidden="true" />
        Today
      </a>

      {task ? (
        <>
          <TaskTitle title={title} done={task.done} onChange={setTitle}
            onBlur={saveTitle} onToggle={() => brain.toggleTask(task)} />
          <TaskWhen task={task} updateTask={brain.updateTask} />
          <TaskOptions task={task} brain={brain} note={note} noteOpen={noteOpen}
            onNoteChange={setNote} onNoteOpen={setNoteOpen} onNoteBlur={flushEdits} />

          <p className="mt-3 px-4 text-[13px] text-ink-muted">Changes save as you make them.</p>
          <TaskDelete onDelete={() => {
            void brain.removeTask(task)
            window.location.hash = href.today
          }} />
        </>
      ) : (
        <p className="glass rounded-[26px] px-4 py-6 text-center text-[15px] text-ink-muted">
          {brain.loading ? 'Loading…' : 'This task doesn’t exist any more.'}
        </p>
      )}
    </div>
  )
}
