import { CheckCircle } from '@/components/ui/check-circle'
import { cn } from '@/lib/utils'

export function TaskTitle({ title, done, onChange, onBlur, onToggle }: {
  title: string
  done: boolean
  onChange: (title: string) => void
  onBlur: () => void
  onToggle: () => void
}) {
  return (
    <section className="mb-4 flex items-start gap-2 px-1">
      <h1 className="sr-only">{title.trim() || 'Task'}</h1>
      <div className="p-2.5">
        <CheckCircle checked={done} onToggle={onToggle} label={done ? 'Mark as not done' : 'Mark as done'} />
      </div>
      <label htmlFor="task-title" className="sr-only">Task</label>
      <textarea
        id="task-title"
        value={title}
        rows={Math.min(4, Math.max(1, Math.ceil(title.length / 30)))}
        onChange={(e) => onChange(e.target.value.replace(/\n/g, ''))}
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
          }
        }}
        className={cn(
          'stage-text min-h-11 max-h-36 min-w-0 flex-1 field-sizing-content resize-none rounded-xl bg-transparent px-1 py-1.5 text-[30px] leading-[1.1] font-semibold tracking-[-0.035em] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
          done ? 'text-ink-muted line-through' : 'text-ink',
        )}
      />
    </section>
  )
}
