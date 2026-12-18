import { ChevronDown } from 'lucide-react'
import { EXERCISE_BY_ID } from '@/body/data/exercises'
import { ExerciseMedia, ExerciseSteps, hasVideo, WatchHow } from '@/body/components/exercise-media'
import { initialSet, lastFinishedSet, planLabel, prefill, setLabel, type SetValues } from '@/body/lib/training'
import { convertWeight, tidy } from '@/body/lib/units'
import { MUSCLES, type LoggedSet, type Rec, type RoutineItem, type WeightUnit } from '@/body/types'
import { SetForm } from './set-form'
import { LoggedSets } from './visit-details'
import { focus, primary, quiet } from './styles'

export function ExerciseStep({ item, sets, workouts, reviews, unit, secondSet, onLog, onEdit, onUndo, onExtra, onNext, onSkip }: {
  item: RoutineItem; sets: LoggedSet[]; workouts: Rec<'workout'>[]; reviews: Rec<'review'>[]; unit: WeightUnit
  secondSet: boolean; onLog: (values: SetValues) => void; onEdit: (set: LoggedSet) => void; onUndo: (set: LoggedSet) => void
  onExtra: () => void; onNext: () => void; onSkip: () => void
}) {
  const exercise = EXERCISE_BY_ID[item.exerciseId]
  const last = lastFinishedSet(item.exerciseId, workouts)
  const defaults = prefill(item.exerciseId, workouts, reviews, unit, last)
  const lastSet = last && { ...last.set, unit, weight: last.set.weight === null ? null : convertWeight(last.set.weight, last.set.unit, unit) }
  const values = initialSet(item, sets.at(-1), { ...defaults, weight: defaults.weight === null || defaults.suggested || last?.set.unit === unit
    ? defaults.weight : Number(tidy(defaults.weight)) }, unit)
  const complete = sets.length >= item.sets
  return (
    <>
      {exercise && <p className="mt-1 text-[15px] text-ink-secondary">{exercise.main.map((muscle) => MUSCLES[muscle]).join(' · ')}</p>}
      <div className="mt-3 rounded-xl bg-surface-2 px-3 py-2.5 text-[15px]">
        <p className="font-bold text-ink">{planLabel(item)}{!complete && item.sets > 1 && ` · Set ${sets.length + 1} of ${item.sets}`}</p>
        <p className="text-ink-secondary">{lastSet ? `Last time: ${setLabel(lastSet)}` : 'First time with this exercise'}</p>
        {defaults.suggested && defaults.weight !== null && (
          <p className="mt-1 font-semibold text-accent">Accepted suggestion · {tidy(defaults.weight)} {unit}</p>
        )}
      </div>
      {exercise && (
        <div className="relative my-1">
          <div className="absolute top-0 right-0"><WatchHow exerciseId={exercise.id} /></div>
          <details>
            <summary className={`flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 rounded-xl px-2 text-[15px] font-semibold text-accent ${focus}`}>
              How to do it <ChevronDown size={16} aria-hidden="true" />
            </summary>
            {!hasVideo(exercise.id) && <ExerciseMedia exerciseId={exercise.id} />}
            <ExerciseSteps exerciseId={exercise.id} />
          </details>
        </div>
      )}
      {!complete && (
        <div className="mt-3">
          {!last && values.weight === null && (exercise?.equipment === 'machine' || exercise?.equipment === 'cable') && (
            <p className="mb-3 text-[15px] text-ink-secondary">Pick a light weight you could lift about 4 more times.</p>
          )}
          <SetForm key={`${sets.length}:${unit}`} initial={values} stepLb={exercise?.stepLb ?? 5} onDone={onLog} />
        </div>
      )}
      {sets.length > 0 && (
        <div className="mt-3 border-t border-border pt-1">
          <LoggedSets sets={sets} onEdit={onEdit} onUndo={onUndo} />
        </div>
      )}
      <div className="mt-1 flex flex-wrap gap-1">
        {complete ? (
          <>
            <button type="button" onClick={onNext} className={primary}>Next step</button>
            <button type="button" onClick={onExtra} className={quiet}>{secondSet ? 'Second set' : 'Add an extra set'}</button>
          </>
        ) : <button type="button" onClick={onSkip} className={quiet}>Skip exercise</button>}
      </div>
    </>
  )
}
