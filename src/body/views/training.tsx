import { ChevronRight, Footprints, Play } from 'lucide-react'
import { useMemo, useState } from 'react'
import { RoutineEditor } from '@/body/components/training/routine-editor'
import { card, focus, primary, quiet } from '@/body/components/training/styles'
import { clearVisitProgress, saveVisitProgress } from '@/body/components/training/visit-progress'
import { VisitDone } from '@/body/components/training/visit-done'
import { WorkoutVisit } from '@/body/components/training/workout-visit'
import { STARTER } from '@/body/data/starter'
import { activeRoutine, exerciseName, nextStep, openWorkout, planLabel, startWorkout, visitCounts } from '@/body/lib/training'
import { bodyHrefTo } from '@/body/router'
import { newId, useLocalDay, useProfile, useRecords, useStore } from '@/body/store'
import type { Muscle, Workout } from '@/body/types'
import { highlightFor, mainMuscles, visitMinutes } from '@/body/lib/home'
import { PageTitle } from '@/body/shell'
import { useCue, type Cue } from '@/body/stage'

export function TrainingView({ id }: { id?: string }) {
  const store = useStore()
  const profile = useProfile()
  const workouts = useRecords('workout')
  const routines = useRecords('routine')
  const reviews = useRecords('review')
  const today = useLocalDay()
  const [finished, setFinished] = useState<Workout | null>(null)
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

  if (finished) {
    return <VisitDone visit={finished} workouts={workouts} target={profile?.weeklyTarget ?? 3} today={today} onClose={() => setFinished(null)} />
  }
  return <NextWorkout onStart={start} />
}

function NextWorkout({ onStart }: { onStart: () => void }) {
  const profile = useProfile()
  const workouts = useRecords('workout')
  const routines = useRecords('routine')
  const routine = useMemo(() => activeRoutine(routines), [routines])
  const { full, short } = visitCounts(workouts)
  const model = profile?.bodyModel === 'female' ? 'female' : 'male'
  useCue(useMemo<Cue>(() => ({ highlight: highlightFor(routine.items), label: '3D body showing the muscles in your next workout.' }), [routine]))

  return (
    <>
      <PageTitle window="window" title="Training" action={(
        <a href={bodyHrefTo('training', 'routine')} className={`${quiet} shrink-0`}>Edit routine</a>
      )} />
      <div className="space-y-3">
        <section className={`${card} overflow-hidden`} aria-label="Next workout">
          <div className="px-5 pt-5 pb-3">
            <h2 className="text-[26px] leading-tight font-semibold tracking-[-0.03em] break-words text-ink">{routine.name}</h2>
            <p className="mt-0.5 text-[15px] text-ink-secondary">Next workout, about {visitMinutes(routine, workouts)} minutes</p>
          </div>
          <ol className="px-2">
            {routine.warmupMinutes > 0 && (
              <li className="flex min-h-[60px] items-center gap-3 px-2">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface-2 text-accent"><Footprints size={22} aria-hidden="true" /></span>
                <span className="flex-1 text-[16px] font-semibold text-ink">Walk or bike</span>
                <span className="shrink-0 text-[14px] text-ink-secondary">{routine.warmupMinutes} min</span>
              </li>
            )}
            {routine.items.map((item, index) => (
              <li key={`${item.exerciseId}:${index}`} className="flex min-h-[60px] items-center gap-3 px-2">
                <MusclePicture muscle={mainMuscles(item.exerciseId)[0]} model={model} />
                <span className="flex-1 text-[16px] font-semibold text-ink">{exerciseName(item.exerciseId)}</span>
                <span className="shrink-0 text-[14px] text-ink-secondary">{planLabel(item)}</span>
              </li>
            ))}
          </ol>
          <div className="p-4 pt-3">
            {profile?.safetyFlag && <p className="mb-3 text-[15px] text-ink-secondary">Please check with your doctor before you start.</p>}
            <button type="button" onClick={onStart} className={primary}><Play size={17} aria-hidden="true" /> Start workout</button>
          </div>
        </section>
        <section aria-label="All-time visits" className={`${card} grid grid-cols-2 divide-x divide-border py-4 text-center`}>
          <div>
            <p className="text-[40px] leading-none font-light tracking-[-0.04em] tabular-nums text-ink">{full}</p>
            <p className="mt-1 text-[14px] text-ink-secondary">Full visits</p>
          </div>
          <div>
            <p className="text-[40px] leading-none font-light tracking-[-0.04em] tabular-nums text-ink">{short}</p>
            <p className="mt-1 text-[14px] text-ink-secondary">Short visits</p>
          </div>
        </section>
        {full + short > 0 && (
          <a href={bodyHrefTo('progress', 'workouts')} className={`${card} ${focus} flex min-h-14 items-center justify-between px-5 text-[16px] font-semibold text-accent`}>
            Workout history <ChevronRight size={18} aria-hidden="true" />
          </a>
        )}
      </div>
    </>
  )
}

function MusclePicture({ muscle, model }: { muscle?: Muscle; model: 'male' | 'female' }) {
  if (!muscle) return <span className="size-12 shrink-0 rounded-2xl bg-holo-back" />
  return <img src={`/body/muscles/${model}/${muscle}.webp`} alt="" width={48} height={48} className="size-12 shrink-0 rounded-2xl bg-holo-back" />
}
