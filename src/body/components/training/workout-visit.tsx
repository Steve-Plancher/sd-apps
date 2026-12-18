import { useEffect, useMemo, useRef, useState } from 'react'
import { Trophy } from 'lucide-react'
import { PopIn } from '@/body/motion'
import { EXERCISE_BY_ID } from '@/body/data/exercises'
import { Sheet } from '@/body/components/exercise-media'
import { exerciseName, initialSet, isNewBest, nextStep, offersSecondSet, prefill, stepName, toFull, toShort, visitSteps, type SetValues } from '@/body/lib/training'
import { tidy } from '@/body/lib/units'
import { dayKey } from '@/body/lib/week'
import { highlightFor, mainMuscles } from '@/body/lib/home'
import { stage, useCue, type Cue } from '@/body/stage'
import { newId, useStore } from '@/body/store'
import { MUSCLES, type LoggedSet, type Rec, type Routine, type WeightUnit, type Workout } from '@/body/types'
import { PageTitle } from '@/body/shell'
import { prettyDay, type DayKey } from '@/lib/dates'
import { ExerciseStep } from './exercise-step'
import { SetForm } from './set-form'
import { SwipeCard } from './swipe-card'
import { LoggedSets, StepPicker } from './visit-details'
import { clearVisitProgress, readVisitProgress, saveVisitProgress, type VisitProgress } from './visit-progress'
import { primary, quiet } from './styles'

const FEELS = [['good', 'Good'], ['ok', 'OK'], ['rough', 'Rough']] as const

export function WorkoutVisit({ workout, routine, workouts, reviews, unit, today, onFinish }: {
  workout: Rec<'workout'>; routine: Routine; workouts: Rec<'workout'>[]; reviews: Rec<'review'>[]; unit: WeightUnit
  today: DayKey; onFinish: (visit: Workout) => void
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
  const stale = workout.date < today
  const steps = visitSteps(workout)
  const step = stale ? 'finish' : steps.includes(progress.step) ? progress.step : nextStep(workout, progress.skipped)
  const firstItem = workout.items.find((item) => item.exerciseId === step)
  const item = firstItem && { ...firstItem, sets: workout.items.filter((row) => row.exerciseId === step).reduce((n, row) => n + row.sets, 0) }
  const sets = workout.sets.filter((set) => set.exerciseId === step)
  const secondSet = !stale && offersSecondSet(workouts, today)
  const latest = workout.sets.at(-1)
  const latestItems = latest ? workout.items.filter((row) => row.exerciseId === latest.exerciseId) : []
  const offerLatestSecondSet = secondSet && latest && latest.exerciseId !== step && latestItems.length === 1
    && latestItems[0].sets === 1 && workout.sets.filter((set) => set.exerciseId === latest.exerciseId).length === 1
  const canFinish = workout.warmupDone || workout.sets.length > 0
  const editSet = workout.sets.find((set) => set.id === setDialog?.setId)
  const extraItem = setDialog && !setDialog.setId ? workout.items.find((row) => row.exerciseId === setDialog.exerciseId) : undefined
  const previous = extraItem && [...workout.sets].reverse().find((set) => set.exerciseId === extraItem.exerciseId)
  const values = editSet ?? (extraItem &&
    initialSet(extraItem, previous, prefill(extraItem.exerciseId, workouts, reviews, unit), unit))

  const [best, setBest] = useState<{ exerciseId: string; label: string } | null>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo(0, 0) }, [step, workout.kind])

  // The body is the progress bar: the plan starts dim, and each muscle lights up as its sets are logged.
  useCue(useMemo<Cue>(() => {
    const highlight = Object.fromEntries(Object.entries(highlightFor(workout.items)).filter(([, v]) => v === 1).map(([muscle]) => [muscle, 0.13])) as NonNullable<Cue['highlight']>
    for (const { exerciseId } of workout.sets) for (const muscle of mainMuscles(exerciseId)) highlight[muscle] = 1
    const lit = Object.values(highlight).filter((v) => v === 1).length
    return { highlight, focus: mainMuscles(step)[0] ?? 'body', label: `3D body. ${lit} of ${Object.keys(highlight).length} muscles in this workout trained.` }
  }, [workout.items, workout.sets, step]))

  async function write(change: (current: Workout) => Workout | null): Promise<Workout | null> {
    let updated: Workout | null = null
    const saved = await store.update('workout', workout.id, (current) => {
      if (!current || current.finishedAt) return null
      updated = change(current)
      return updated
    })
    return saved ? updated : null
  }

  function go(to: string, skipped = progress.skipped) {
    const next = { ...progress, step: to, skipped }
    setStepSaveFailed(!saveVisitProgress(workout.id, next))
    setProgress(next)
    if (step === to) heading.current?.focus()
  }

  function advance(updated: Workout = workout) {
    const skipped = progress.skipped.filter((id) => id !== step)
    go(nextStep(updated, skipped, step), skipped)
  }

  function skip() {
    const skipped = [...new Set([...progress.skipped, step])]
    go(nextStep(workout, skipped, step), skipped)
  }

  async function log(exerciseId: string, values: SetValues, moveOn: boolean) {
    const updated = await write((current) => {
      if (current.date < dayKey() || !current.items.some((row) => row.exerciseId === exerciseId)) return null
      const count = current.sets.filter((set) => set.exerciseId === exerciseId).length
      if (moveOn && (count !== sets.length || current.kind !== workout.kind)) return null
      return { ...current, sets: [...current.sets, { ...values, id: newId(), exerciseId, at: new Date().toISOString() }] }
    })
    if (!updated) return
    stage.pulse(mainMuscles(exerciseId))
    const record = isNewBest({ ...values, exerciseId }, workouts) && !workout.sets.some((s) => s.exerciseId === exerciseId && (s.weight ?? 0) >= (values.weight ?? 0))
    if (record) stage.sweep()
    if (record) setBest({ exerciseId, label: `${tidy(values.weight!)} ${values.unit}` })
    const total = updated.sets.filter((set) => set.exerciseId === exerciseId).length
    setStatus(`Set ${total} logged for ${exerciseName(exerciseId)}.${record ? ' New best.' : ''}`)
    const planned = updated.items.filter((row) => row.exerciseId === exerciseId).reduce((n, row) => n + row.sets, 0)
    if (moveOn && total >= planned) advance(updated)
    if (!moveOn) setSetDialog(null)
  }

  async function changeSet(set: LoggedSet, values?: SetValues) {
    const updated = await write((current) => {
      if (!current.sets.some((row) => row.id === set.id)) return null
      const sets = values ? current.sets.map((row) => row.id === set.id ? { ...row, ...values } : row)
        : current.sets.filter((row) => row.id !== set.id)
      return { ...current, sets }
    })
    if (!updated) return
    setStatus(`${exerciseName(set.exerciseId)} set ${values ? 'updated' : 'undone'}.`)
    setSetDialog(null)
    if (!stale && !values && steps.includes(set.exerciseId)) go(set.exerciseId)
  }

  async function switchPlan() {
    const updated = await write((current) => {
      if (current.kind !== workout.kind || current.date < dayKey()) return null
      return current.kind === 'full' ? toShort(current, progress.routine) : toFull(current, progress.routine)
    })
    if (updated) go(nextStep(updated, progress.skipped))
  }

  async function finish() {
    const updated = await write((current) => current.warmupDone || current.sets.length
      ? { ...current, finishedAt: new Date().toISOString() } : null)
    if (!updated) return
    clearVisitProgress(workout.id)
    onFinish(updated)
  }

  async function discardVisit() {
    if (!await store.remove('workout', workout.id, (current) => !current.finishedAt)) return
    clearVisitProgress(workout.id)
    setDiscard(false)
  }

  const openEdit = (set: LoggedSet) => setSetDialog({ exerciseId: set.exerciseId, setId: set.id })
  const openExtra = (exerciseId: string) => setSetDialog({ exerciseId })

  return (
    <>
      <div className="[&_h1]:wrap-anywhere">
        <PageTitle window="workout" title={workout.name} action={!stale && (
          <button type="button" onClick={switchPlan} className={`${quiet} glass shrink-0`}>
            {workout.kind === 'full' ? 'Short version' : 'Full version'}
          </button>
        )} />
      </div>
      <div className="space-y-3">
        {best && best.exerciseId !== step && latest?.exerciseId === best.exerciseId && (
          <PopIn key={best.exerciseId} className="glass flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] text-ink">
            <Trophy size={18} className="shrink-0 text-accent" aria-hidden="true" />
            <span><b>New best.</b> {exerciseName(best.exerciseId)}, {best.label}</span>
          </PopIn>
        )}
        <SwipeCard key={`${workout.kind}:${step}`} swipe={Boolean(item) && sets.length < item!.sets}
          behind={step === 'finish' ? [] : steps.slice(steps.indexOf(step) + 1, steps.indexOf(step) + 3).map(stepName)}>
          <p className="flex justify-between gap-3 text-[14px] text-ink-secondary">
            <span className={item ? undefined : 'hidden'}>{item && mainMuscles(step).map((muscle) => MUSCLES[muscle]).join(', ')}</span>
            <span className="shrink-0 tabular-nums">
              {workout.kind === 'short' ? 'Short visit' : 'Full visit'}{!stale && step !== 'finish' && `, step ${steps.indexOf(step) + 1} of ${steps.length - 1}`}
            </span>
          </p>
          <h2 ref={heading} tabIndex={-1} className="scroll-mt-24 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-ink outline-none">
            {stale ? `Finish your ${prettyDay(workout.date)} visit` : stepName(step)}
          </h2>
          {step === 'warmup' && (
            <>
              <p className="mt-2 text-[16px] text-ink-secondary">Walk or bike at an easy pace for {workout.warmupMinutes} {workout.warmupMinutes === 1 ? 'minute' : 'minutes'}.</p>
              <button type="button" className={`${primary} mt-5`} onClick={async () => {
                const updated = workout.warmupDone ? workout : await write((current) =>
                  current.date < dayKey() ? null : { ...current, warmupDone: true })
                if (updated) advance(updated)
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
                        onClick={() => { write((current) => ({ ...current, feel: feel === current.feel ? null : feel })) }}>{label}</button>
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
        </SwipeCard>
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
