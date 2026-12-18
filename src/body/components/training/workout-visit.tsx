import { useEffect, useRef, useState } from 'react'
import { EXERCISE_BY_ID } from '@/body/data/exercises'
import { Sheet } from '@/body/components/exercise-media'
import { exerciseName, initialSet, nextStep, offersSecondSet, prefill, stepName, toFull, toShort, visitSteps, type SetValues } from '@/body/lib/training'
import { dayKey } from '@/body/lib/week'
import { newId, useStore } from '@/body/store'
import type { LoggedSet, Rec, Routine, WeightUnit, Workout } from '@/body/types'
import { PageTitle } from '@/components/layout/app-shell'
import { prettyDay } from '@/lib/dates'
import { ExerciseStep } from './exercise-step'
import { SetForm } from './set-form'
import { LoggedSets, StepPicker } from './visit-details'
import { clearVisitProgress, readVisitProgress, saveVisitProgress, type VisitProgress } from './visit-progress'
import { card, primary, quiet } from './styles'

const FEELS = [['good', 'Good'], ['ok', 'OK'], ['rough', 'Rough']] as const

export function WorkoutVisit({ workout, routine, workouts, reviews, unit, now, onFinish }: {
  workout: Rec<'workout'>; routine: Routine; workouts: Rec<'workout'>[]; reviews: Rec<'review'>[]; unit: WeightUnit
  now: Date; onFinish: (kind: Workout['kind']) => void
}) {
  const store = useStore()
  const [progress, setProgress] = useState<VisitProgress>(() => readVisitProgress(workout.id) ?? {
    step: nextStep(workout, []), skipped: [], routine,
  })
  const [discard, setDiscard] = useState(false)
  const [setDialog, setSetDialog] = useState<{ exerciseId: string; setId?: string } | null>(null)
  const [status, setStatus] = useState('')
  const [stepSaveFailed, setStepSaveFailed] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const stale = workout.date < dayKey(now)
  const steps = visitSteps(workout)
  const step = stale ? 'finish' : steps.includes(progress.step) ? progress.step : nextStep(workout, progress.skipped)
  const firstItem = workout.items.find((item) => item.exerciseId === step)
  const item = firstItem && { ...firstItem, sets: workout.items.filter((row) => row.exerciseId === step).reduce((n, row) => n + row.sets, 0) }
  const sets = workout.sets.filter((set) => set.exerciseId === step)
  const secondSet = !stale && offersSecondSet(workouts, now)
  const latest = workout.sets.at(-1)
  const latestItems = latest ? workout.items.filter((row) => row.exerciseId === latest.exerciseId) : []
  const offerLatestSecondSet = secondSet && latest && latest.exerciseId !== step && latestItems.length === 1
    && latestItems[0].sets === 1 && workout.sets.filter((set) => set.exerciseId === latest.exerciseId).length === 1
  const canFinish = workout.warmupDone || workout.sets.length > 0
  const editSet = workout.sets.find((set) => set.id === setDialog?.setId)
  const extraItem = setDialog && !setDialog.setId ? workout.items.find((row) => row.exerciseId === setDialog.exerciseId) : undefined
  const values = editSet ?? (extraItem && initialSet(extraItem, workout.sets.findLast((set) => set.exerciseId === extraItem.exerciseId),
    prefill(extraItem.exerciseId, workouts, reviews, unit), unit))

  useEffect(() => { heading.current?.focus() }, [step, workout.kind])

  function write(change: Partial<Workout>): boolean {
    const current = store.all('workout').find((visit) => visit.id === workout.id && !visit.finishedAt)
    if (!current) return false
    store.put('workout', current.id, { ...current, ...change })
    return !store.error
  }

  function go(to: string, skipped = progress.skipped) {
    const next = { ...progress, step: to, skipped }
    setStepSaveFailed(!saveVisitProgress(workout.id, next))
    setProgress(next)
    if (step === to) heading.current?.focus()
  }

  function advance(updated = workout) {
    const skipped = progress.skipped.filter((id) => id !== step)
    go(nextStep(updated, skipped, step), skipped)
  }

  function skip() {
    const skipped = [...new Set([...progress.skipped, step])]
    go(nextStep(workout, skipped, step), skipped)
  }

  function log(exerciseId: string, values: SetValues, moveOn: boolean) {
    const current = store.all('workout').find((visit) => visit.id === workout.id)
    if (!current || current.finishedAt) return
    const allSets = [...current.sets, { ...values, id: newId(), exerciseId, at: new Date().toISOString() }]
    if (!write({ sets: allSets })) return
    const total = allSets.filter((set) => set.exerciseId === exerciseId).length
    setStatus(`Set ${total} logged for ${exerciseName(exerciseId)}.`)
    const planned = current.items.filter((row) => row.exerciseId === exerciseId).reduce((n, row) => n + row.sets, 0)
    if (moveOn && total >= planned) advance({ ...current, sets: allSets })
    if (!moveOn) setSetDialog(null)
  }

  function changeSet(set: LoggedSet, values?: SetValues) {
    const current = store.all('workout').find((visit) => visit.id === workout.id)
    if (!current || !current.sets.some((row) => row.id === set.id)) return
    const allSets = values ? current.sets.map((row) => row.id === set.id ? { ...row, ...values } : row)
      : current.sets.filter((row) => row.id !== set.id)
    if (!write({ sets: allSets })) return
    setStatus(`${exerciseName(set.exerciseId)} set ${values ? 'updated' : 'undone'}.`)
    setSetDialog(null)
    if (!stale && !values && steps.includes(set.exerciseId)) go(set.exerciseId)
  }

  function switchPlan() {
    const updated = workout.kind === 'full' ? toShort(workout, progress.routine) : toFull(workout, progress.routine)
    if (write({ kind: updated.kind, items: updated.items, warmupMinutes: updated.warmupMinutes })) {
      go(nextStep(updated, progress.skipped))
    }
  }

  function finish() {
    if (!canFinish || !write({ finishedAt: new Date().toISOString() })) return
    clearVisitProgress(workout.id)
    onFinish(workout.kind)
  }

  function discardVisit() {
    store.remove('workout', workout.id)
    if (!store.error) clearVisitProgress(workout.id)
    setDiscard(false)
  }

  const openEdit = (set: LoggedSet) => setSetDialog({ exerciseId: set.exerciseId, setId: set.id })
  const openExtra = (exerciseId: string) => setSetDialog({ exerciseId })

  return (
    <>
      <div className="[&_h1]:wrap-anywhere">
        <PageTitle title={workout.name} action={!stale && (
          <button type="button" onClick={switchPlan} className={`${quiet} shrink-0 border border-border`}>
            {workout.kind === 'full' ? 'Short version' : 'Full version'}
          </button>
        )} />
      </div>
      <div className="space-y-3">
        <section className={`${card} p-4 sm:p-6`}>
          <p className="text-[14px] font-semibold text-ink-muted">
            {workout.kind === 'short' ? 'Short visit' : 'Full visit'}
            {!stale && step !== 'finish' && ` · Step ${steps.indexOf(step) + 1} of ${steps.length - 1}`}
          </p>
          <h2 ref={heading} tabIndex={-1} className="mt-1 scroll-mt-24 text-[26px] leading-tight font-bold tracking-tight text-ink focus-visible:outline-accent">
            {stale ? `Finish your ${prettyDay(workout.date)} visit` : stepName(step)}
          </h2>
          {step === 'warmup' && (
            <>
              <p className="mt-2 text-[16px] text-ink-secondary">Walk or bike at an easy pace for {workout.warmupMinutes} {workout.warmupMinutes === 1 ? 'minute' : 'minutes'}.</p>
              <button type="button" className={`${primary} mt-5`} onClick={() => {
                if (workout.warmupDone || write({ warmupDone: true })) advance({ ...workout, warmupDone: true })
              }}>{workout.warmupDone ? 'Next step' : 'Done'}</button>
              {!workout.warmupDone && <button type="button" className={quiet} onClick={skip}>Skip warm-up</button>}
            </>
          )}
          {item && (
            <ExerciseStep key={item.exerciseId} item={item} sets={sets} workouts={workouts} reviews={reviews} unit={unit}
              secondSet={secondSet && item.sets === 1 && sets.length === 1} onLog={(set) => log(item.exerciseId, set, true)}
              onEdit={openEdit} onUndo={changeSet} onExtra={() => openExtra(item.exerciseId)} onNext={() => advance()} onSkip={skip} />
          )}
          {step === 'finish' && (
            <>
              {stale && <p className="mt-2 text-[15px] text-ink-secondary">This visit will count on the day you started it.</p>}
              <p className="mt-2 text-[16px] text-ink-secondary">
                {workout.warmupDone && 'Warm-up done · '}{workout.sets.length} {workout.sets.length === 1 ? 'set' : 'sets'} logged
              </p>
              <div className="mt-2"><LoggedSets sets={workout.sets} showExercise onEdit={openEdit} onUndo={changeSet} /></div>
              {canFinish ? (
                <fieldset className="mt-4">
                  <legend className="text-[16px] font-bold text-ink">How did it feel? <span className="text-[15px] font-normal text-ink-muted">(optional)</span></legend>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {FEELS.map(([feel, label]) => (
                      <button key={feel} type="button" aria-pressed={feel === workout.feel}
                        className={`${quiet} border ${feel === workout.feel ? 'border-accent bg-surface-2' : 'border-border'}`}
                        onClick={() => { write({ feel: feel === workout.feel ? null : feel }) }}>{label}</button>
                    ))}
                  </div>
                </fieldset>
              ) : <p className="mt-3 text-[15px] text-ink-secondary">{stale ? 'There’s nothing logged for this visit yet.' : 'Log a set or the warm-up to count this visit.'}</p>}
              {canFinish && <button type="button" onClick={finish} className={`${primary} mt-4`}>Finish visit</button>}
            </>
          )}
          {offerLatestSecondSet && (
            <button type="button" onClick={() => openExtra(latest.exerciseId)} className={`${quiet} mt-1`}>
              Second set · {exerciseName(latest.exerciseId)}
            </button>
          )}
          {!stale && latest && step !== 'finish' && latest.exerciseId !== step && (
            <button type="button" onClick={() => changeSet(latest)} className={`${quiet} mt-1`}>Undo last set</button>
          )}
        </section>
        {!stale && <StepPicker workout={workout} step={step} skipped={progress.skipped}
          onJump={(to) => go(to, progress.skipped.filter((id) => id !== to))} />}
        <div className="flex flex-wrap gap-1">
          {!stale && step !== 'finish' && canFinish && <button type="button" className={quiet} onClick={() => go('finish')}>Finish early</button>}
          <button type="button" className={`${quiet} text-ink-secondary`} onClick={() => setDiscard(true)}>Discard visit</button>
        </div>
        <p role="status" className={stepSaveFailed ? 'text-[15px] text-ink-secondary' : 'sr-only'}>
          {stepSaveFailed ? 'This device couldn’t save your place in the workout.' : status}
        </p>
      </div>
      {discard && (
        <Sheet title="Discard this visit?" onClose={() => setDiscard(false)}>
          <p className="mb-4 text-[15px] text-ink-secondary">This removes the visit and any sets you logged in it.</p>
          <button type="button" className={primary} onClick={discardVisit}>Discard visit</button>
          <button type="button" className={`${quiet} mt-1 w-full`} onClick={() => setDiscard(false)}>Keep visit</button>
        </Sheet>
      )}
      {setDialog && values && (
        <Sheet title={`${editSet ? 'Edit set' : 'Extra set'} · ${exerciseName(setDialog.exerciseId)}`} onClose={() => setSetDialog(null)}>
          <SetForm initial={values} stepLb={EXERCISE_BY_ID[setDialog.exerciseId]?.stepLb ?? 5}
            onDone={(newValues) => editSet ? changeSet(editSet, newValues) : log(setDialog.exerciseId, newValues, false)} />
        </Sheet>
      )}
    </>
  )
}
