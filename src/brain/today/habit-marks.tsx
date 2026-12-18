import { cn } from '@/lib/utils'

export function HabitMarks({ done, total }: { done: number; total: number }) {
  return (
    <div role="img" aria-label={`${done} of ${total} done`} className={total ? 'mt-3 flex' : 'sr-only'}
      style={{ gap: total ? `min(0.375rem, ${24 / total}%)` : undefined }}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} aria-hidden="true" className={cn('h-1.5 flex-1 rounded-full', i < done ? 'bg-accent' : 'bg-(--track)')} />
      ))}
    </div>
  )
}
