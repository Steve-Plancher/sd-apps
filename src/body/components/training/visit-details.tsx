import { Check, ChevronDown } from 'lucide-react'
import { exerciseName, setLabel, stepDone, stepName, visitSteps } from '@/body/lib/training'
import type { LoggedSet, Workout } from '@/body/types'
import { card, focus, quiet } from './styles'

export function StepPicker({ workout, step, skipped, onJump }: {
  workout: Workout; step: string; skipped: string[]; onJump: (step: string) => void
}) {
  return (
    <details className={card}>
      <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between rounded-2xl px-4 text-[15px] font-semibold text-ink ${focus}`}>
        Workout steps <ChevronDown size={17} aria-hidden="true" />
      </summary>
      <ol className="divide-y divide-border border-t border-border">
        {visitSteps(workout).map((id) => (
          <li key={id}>
            <button type="button" aria-current={id === step ? 'step' : undefined} onClick={(event) => {
              event.currentTarget.closest('details')?.removeAttribute('open')
              onJump(id)
            }} className={`${focus} flex min-h-11 w-full items-center gap-2 px-4 py-2 text-left text-[15px] text-ink hover:bg-surface-2`}>
              <span className="mr-auto">{stepName(id)}</span>
              {id === step && <span className="text-ink-muted">Current</span>}
              {stepDone(workout, id) ? <Check size={17} className="text-accent" aria-label="Done" />
                : skipped.includes(id) && <span className="text-ink-muted">Skipped</span>}
            </button>
          </li>
        ))}
      </ol>
    </details>
  )
}

export function LoggedSets({ sets, showExercise = false, onEdit, onUndo }: {
  sets: LoggedSet[]; showExercise?: boolean; onEdit: (set: LoggedSet) => void; onUndo: (set: LoggedSet) => void
}) {
  if (!sets.length) return null
  return (
    <ul className="divide-y divide-border">
      {sets.map((set, index) => (
        <li key={set.id} className="flex items-center gap-1 py-1">
          <div className="min-w-0 flex-1 break-words">
            <p className="text-[15px] font-semibold text-ink">{showExercise ? exerciseName(set.exerciseId) : `Set ${index + 1}`}</p>
            <p className="text-[14px] text-ink-secondary">{setLabel(set)}</p>
          </div>
          <button type="button" className={quiet} aria-label={`Edit ${exerciseName(set.exerciseId)} set ${index + 1}`}
            onClick={() => onEdit(set)}>Edit</button>
          <button type="button" className={quiet} aria-label={`Undo ${exerciseName(set.exerciseId)} set ${index + 1}`}
            onClick={() => onUndo(set)}>Undo</button>
        </li>
      ))}
    </ul>
  )
}
