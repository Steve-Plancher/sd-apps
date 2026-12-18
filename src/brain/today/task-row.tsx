import { CalendarDays, Check, Flag, Repeat, StickyNote, Trash2 } from 'lucide-react'
import { animate, useIsPresent, useMotionValue, useTransform } from 'motion/react'
import * as m from 'motion/react-m'
import { useRef, type PointerEvent, type Ref } from 'react'
import { LAND } from '@/components/motion'
import { CheckCircle } from '@/components/ui/check-circle'
import type { Task } from '@/lib/api'
import { repeats } from '@/lib/recurrence'
import { href } from '@/lib/router'
import { describeDue, priorityLabel, priorityTone } from '@/lib/tasks'
import { cn } from '@/lib/utils'

const DELETE_REVEAL = 64

type Props = {
  ref?: Ref<HTMLLIElement>
  task: Task
  still: boolean
  onToggle: (task: Task) => void
  onRemove: (task: Task) => void
}

export function TaskRow({ ref, task, still, onToggle, onRemove }: Props) {
  const present = useIsPresent()
  const x = useMotionValue(0)
  const checkWidth = useTransform(x, (value) => Math.max(0, value))
  const deleteWidth = useTransform(x, (value) => Math.max(0, -value))
  const resting = useRef(0)
  const grip = useRef<{ id: number; x: number; y: number; from: number; held: boolean } | null>(null)
  const suppressClick = useRef(false)

  function settle(to: number) {
    resting.current = to
    if (still) x.jump(to)
    else animate(x, to, LAND)
  }

  function toggle() {
    settle(0)
    onToggle(task)
  }

  function remove() {
    settle(0)
    onRemove(task)
  }

  function down(e: PointerEvent<HTMLLIElement>) {
    if (!present || !e.isPrimary || e.button !== 0) return
    suppressClick.current = false
    grip.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: 0, held: false }
  }

  function move(e: PointerEvent<HTMLLIElement>) {
    const g = grip.current
    if (g?.id !== e.pointerId) return
    const dx = e.clientX - g.x, dy = e.clientY - g.y
    if (!g.held) {
      if (Math.hypot(dx, dy) < 8) return
      // Leave vertical gestures to the page before capturing sideways pulls.
      if (Math.abs(dy) >= Math.abs(dx)) { grip.current = null; return }
      g.held = true
      g.from = x.get()
      suppressClick.current = true
      x.stop()
      e.currentTarget.setPointerCapture(e.pointerId)
      window.getSelection()?.removeAllRanges()
    }
    if (!still) x.set(g.from + dx)
  }

  function end(e: PointerEvent<HTMLLIElement>) {
    const g = grip.current
    if (g?.id !== e.pointerId) return
    grip.current = null
    if (!g.held) return

    if (e.type === 'pointerup') {
      const dx = e.clientX - g.x
      const offset = g.from + dx
      if (offset >= 88) return toggle()
      // However far it's pulled, left only uncovers the button: deleting can't be undone.
      if (dx <= -48) return settle(-DELETE_REVEAL)
      if (dx >= 48) return settle(0)
    }
    settle(resting.current)
  }

  return (
    <m.li ref={ref} inert={!present} layout={still ? false : 'position'} transition={LAND}
      initial={still ? false : { opacity: 0, y: 8 }} animate={still ? undefined : { opacity: 1, y: 0 }}
      exit={still ? undefined : { opacity: 0, y: -8 }}
      onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      onLostPointerCapture={(e) => { if (e.target === e.currentTarget) end(e) }}
      onPointerLeave={(e) => { if (!grip.current?.held) end(e) }}
      onClickCapture={(e) => {
        if (suppressClick.current && e.detail > 0) { e.preventDefault(); e.stopPropagation() }
      }}
      className="relative touch-pan-y overflow-hidden border-b border-border last:border-b-0">
      <m.div aria-hidden="true" style={{ width: checkWidth }} className="pointer-events-none absolute inset-y-0 left-0 max-w-full overflow-hidden bg-accent/15 text-accent">
        <Check size={22} strokeWidth={3} className="absolute top-1/2 left-4 -translate-y-1/2" />
      </m.div>
      <m.div aria-hidden="true" style={{ width: deleteWidth }} className="pointer-events-none absolute inset-y-0 right-0 max-w-full bg-critical/10" />
      <m.div style={{ x }} className="relative flex min-h-14 items-center gap-3 pr-14 pl-4">
        <CheckCircle
          checked={task.done}
          onToggle={toggle}
          label={task.done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`}
        />
        <a href={href.task(task.id)} draggable={false} className="min-w-0 flex-1 py-3">
          <span className={cn('block text-[16px] leading-snug break-words', task.done ? 'text-ink-muted line-through' : 'text-ink')}>
            {task.title}
          </span>
          <TaskMeta task={task} />
        </a>
      </m.div>
      <m.button type="button" onClick={remove} aria-label={`Delete “${task.title}”`} style={{ x: checkWidth }}
        className="absolute inset-y-0 right-2 my-auto flex size-11 items-center justify-center rounded-full text-ink-muted hover:text-critical focus-visible:outline-2 focus-visible:outline-accent">
        <Trash2 size={17} aria-hidden="true" />
      </m.button>
    </m.li>
  )
}

/** The one-line summary under a task: due date and priority, only when set. */
function TaskMeta({ task }: { task: Task }) {
  const due = describeDue(task.due_date, task.due_time, task.done)
  const hasPriority = task.priority !== 'none'
  const repeating = repeats(task)
  const hasNote = task.notes.trim() !== ''
  if (!due && !hasPriority && !repeating && !hasNote) return null
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] font-semibold">
      {due && (
        <span className={cn('inline-flex items-center gap-1', due.overdue ? 'text-critical' : due.soon ? 'text-accent' : 'text-ink-muted')}>
          <CalendarDays size={13} aria-hidden="true" />
          {due.overdue || due.label.startsWith('Today') || due.label.startsWith('Tomorrow') ? due.label : `Due ${due.label}`}
        </span>
      )}
      {repeating && <Repeat size={13} className="text-ink-muted" aria-label="Repeats" />}
      {hasNote && <StickyNote size={13} className="text-ink-muted" aria-label="Has a note" />}
      {hasPriority && (
        <span className={cn('inline-flex items-center gap-1', task.done ? 'text-ink-muted' : priorityTone[task.priority])}>
          <Flag size={13} className="fill-current" aria-hidden="true" />
          {priorityLabel(task.priority)}
        </span>
      )}
    </span>
  )
}
