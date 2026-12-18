import { Check, ChevronRight, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { RoutineEditor } from '@/body/components/training/routine-editor'
import { card, focus, primary, quiet } from '@/body/components/training/styles'
import { clearVisitProgress, saveVisitProgress } from '@/body/components/training/visit-progress'
import { WorkoutVisit } from '@/body/components/training/workout-visit'
import { STARTER } from '@/body/data/starter'
import { activeRoutine, exerciseName, nextStep, openWorkout, planLabel, startWorkout, visitCounts } from '@/body/lib/training'
import { bodyHrefTo } from '@/body/router'
import { newId, useLocalDay, useProfile, useRecords, useStore } from '@/body/store'
import type { Workout } from '@/body/types'
import { PageTitle } from '@/components/layout/app-shell'

export function TrainingView({ id }: { id?: string }) {
  const store = useStore()
  const profile = useProfile()
  const workouts = useRecords('workout')
  const routines = useRecords('routine')
  const reviews = useRecords('review')
  const today = useLocalDay()
  const [finished, setFinished] = useState<Workout['kind'] | null>(null)
  const confirmation = useRef<HTMLDivElement>(null)
  useEffect(() => { if (finished) confirmation.current?.focus() }, [finished])
  const routine = activeRoutine(routines)
  const workout = openWorkout(workouts)

  if (id === 'routine') return <RoutineEditor key={routine.id} routine={routine} />

  if (workout) {
    const savedRoutine = routines.find((row) => row.id === workout.routineId) ?? STARTER
    const current = { items: workout.items, warmupMinutes: workout.warmupMinutes }
    const plan = workout.kind === 'full' ? { ...savedRoutine, ...current } : { ...savedRoutine, short: current }
    return <WorkoutVisit key={workout.id} workout={workout} routine={plan} workouts={workouts} reviews={reviews}
      today={today} unit={profile?.weightUnit ?? 'lb'} onFinish={setFinished} />
  }

  const { full, short } = visitCounts(workouts)

  async function start() {
    if (openWorkout(await store.latest('workout'))) return
    const current = activeRoutine(await store.latest('routine'))
    const visit = startWorkout(current, new Date())
    const id = newId()
    // First, because the workout screen reads it the moment the visit is stored.
    saveVisitProgress(id, { step: nextStep(visit, []), skipped: [], routine: current })
    if (!await store.put('workout', id, visit)) return clearVisitProgress(id)
    setFinished(null)
  }

  return (
    <>
      <PageTitle title="Training" action={(
        <a href={bodyHrefTo('training', 'routine')} className={`${quiet} shrink-0`}>Edit routine</a>
      )} />
      <div className="space-y-3">
        {finished && (
          <div ref={confirmation} tabIndex={-1} role="status" className={`${card} ${focus} flex items-center gap-3 p-4`}>
            <Check size={22} className="shrink-0 text-accent" aria-hidden="true" />
            <div>
              <p className="font-bold text-ink">That counts</p>
              <p className="text-[15px] text-ink-secondary">Your {finished} visit is logged.</p>
            </div>
          </div>
        )}
        <section className={`${card} overflow-hidden`} aria-label="Next workout">
          <div className="border-b border-border px-4 py-4 sm:px-5">
            <p className="text-[14px] font-semibold text-ink-muted">Next workout</p>
            <h2 className="mt-0.5 text-[24px] leading-tight font-bold tracking-tight break-words text-ink">{routine.name}</h2>
          </div>
          <ol className="divide-y divide-border">
            {routine.warmupMinutes > 0 && (
              <li className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 sm:px-5">
                <span className="text-[16px] font-semibold text-ink">Walk or bike</span>
                <span className="shrink-0 text-[14px] text-ink-secondary">{routine.warmupMinutes} min</span>
              </li>
            )}
            {routine.items.map((item, index) => (
              <li key={`${item.exerciseId}:${index}`} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 sm:px-5">
                <span className="text-[16px] font-semibold text-ink">{exerciseName(item.exerciseId)}</span>
                <span className="shrink-0 text-[14px] text-ink-secondary">{planLabel(item)}</span>
              </li>
            ))}
          </ol>
          <div className="border-t border-border p-4 sm:p-5">
            {profile?.safetyFlag && <p className="mb-3 text-[15px] text-ink-secondary">Please check with your doctor before you start.</p>}
            <button type="button" onClick={start} className={primary}><Play size={17} aria-hidden="true" /> Start workout</button>
          </div>
        </section>
        <section aria-label="All-time visits" className={`${card} grid grid-cols-2 divide-x divide-border py-3 text-center`}>
          <div>
            <p className="text-[22px] font-bold tabular-nums text-ink">{full}</p>
            <p className="text-[14px] text-ink-muted">Full visits</p>
          </div>
          <div>
            <p className="text-[22px] font-bold tabular-nums text-ink">{short}</p>
            <p className="text-[14px] text-ink-muted">Short visits</p>
          </div>
        </section>
        {full + short > 0 && (
          <a href={bodyHrefTo('progress', 'workouts')} className={`${card} ${focus} flex min-h-12 items-center justify-between px-4 text-[15px] font-semibold text-accent`}>
            Workout history <ChevronRight size={18} aria-hidden="true" />
          </a>
        )}
      </div>
    </>
  )
}
