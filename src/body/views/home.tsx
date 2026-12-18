import { Check, ChevronRight, Layers, Play, Ruler } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { ExerciseMedia, ExerciseSteps, hasVideo, Sheet } from '@/body/components/exercise-media'
import { GettingStarted } from '@/body/components/home/getting-started'
import { WeekMarks } from '@/body/components/home/week-marks'
import { useToday } from '@/body/components/measure/use-today'
import { exercisesFor, type Exercise } from '@/body/data/exercises'
import { STARTER } from '@/body/data/starter'
import { estimateBody } from '@/body/lib/body-fat'
import { agoLabel, fatStrength, highlightFor, lastTrained, LAYERS, recentGlow, todayLine, type Layer } from '@/body/lib/home'
import { changeSince, SITE_LABELS, tapeDue } from '@/body/lib/measure'
import { activeRoutine, openWorkout } from '@/body/lib/training'
import { tidy } from '@/body/lib/units'
import { visitsInWeek, weekStart } from '@/body/lib/week'
import { PopIn } from '@/body/motion'
import { bodyHref, bodyHrefTo } from '@/body/router'
import { SectionLabel } from '@/body/shell'
import { stage, useCue, useRoom, useStageFailed, type Cue } from '@/body/stage'
import { useProfile, useRecords } from '@/body/store'
import { MUSCLES, TAPE_SITES, type Muscle, type TapeSite } from '@/body/types'
import { cn } from '@/lib/utils'

const LAYER_KEY = 'sdbt-home-layers'

function savedLayers(): Layer[] {
  try {
    const list = JSON.parse(localStorage.getItem(LAYER_KEY) ?? '') as unknown
    return Array.isArray(list) ? list.filter((l): l is Layer => typeof l === 'string' && Object.hasOwn(LAYERS, l)) : ['workout']
  } catch {
    return ['workout']
  }
}

export function HomeView(_props: { id?: string }) {
  const profile = useProfile()
  const routines = useRecords('routine')
  const workouts = useRecords('workout')
  const readings = useRecords('reading')
  const [layers, setLayers] = useState(savedLayers)
  const [menu, setMenu] = useState(false)
  const [muscle, setMuscle] = useState<Muscle | null>(null)
  const failed = useStageFailed()
  const layerButton = useRef<HTMLButtonElement>(null)
  const today = useToday()

  const open = openWorkout(workouts)
  const routine = useMemo(() => activeRoutine(routines), [routines])
  const model = profile?.bodyModel === 'female' ? 'female' : 'male'
  const lengthUnit = profile?.lengthUnit ?? 'in'
  const throughToday = useMemo(() => readings.filter(({ date }) => date <= today), [readings, today])
  const estimate = useMemo(
    () => profile ? estimateBody(throughToday, profile, today) : null, [throughToday, profile, today])
  const changes = useMemo(
    () => TAPE_SITES.map((site) => ({ site, change: changeSince(throughToday, site, lengthUnit) })).filter(
      (c): c is { site: TapeSite; change: number } => c.change !== null),
    [throughToday, lengthUnit])

  const moved = changes.filter((c) => Math.abs(c.change) >= 0.05)

  const items = open?.items ?? routine.items ?? STARTER.items
  useRoom('home')
  // Read once per visit to this screen: the glow fades over days, not while you watch.
  const [now] = useState(() => new Date())
  const trained = useMemo(() => lastTrained(workouts, now), [workouts, now])
  const highlight = useMemo(() => layers.includes('workout') ? highlightFor(items) : {}, [layers, items])
  useCue(useMemo<Cue>(() => {
    const lit = (Object.keys(highlight) as Muscle[]).filter((m) => highlight[m] === 1)
    return {
      highlight, onPick: setMuscle,
      recent: layers.includes('recent') ? recentGlow(trained, now) : undefined,
      fat: layers.includes('fat') && estimate ? fatStrength(estimate.fatPercent) : null,
      lean: layers.includes('lean') && estimate !== null,
      rings: layers.includes('changes')
        ? changes.map(({ site, change }) => ({ site, trend: Math.abs(change) < 0.05 ? 'same' : change > 0 ? 'up' : 'down' }))
        : [],
      label: `3D body.${lit.length ? ` Lit: ${lit.map((m) => MUSCLES[m]).join(', ')}.` : ''} The muscle list below does the same job.`,
    }
  }, [highlight, layers, estimate, changes, trained, now]))

  const toggle = (layer: Layer) => {
    const next = layers.includes(layer) ? layers.filter((l) => l !== layer) : [...layers, layer]
    setLayers(next)
    try {
      localStorage.setItem(LAYER_KEY, JSON.stringify(next))
    } catch {
      /* the choice just won't be remembered */
    }
  }
  const visits = useMemo(() => visitsInWeek(workouts.filter(({ date }) => date <= today), weekStart(today)).length, [workouts, today])
  const target = profile?.weeklyTarget ?? 3
  const line = useMemo(() => todayLine({ open, routine, workouts, target, today }), [open, routine, workouts, target, today])

  return (
    <>
      <h1 className="sr-only">Home</h1>
      <div data-gap className="relative z-20 flex h-[calc(57dvh-4.5rem)] items-start split:h-auto split:pb-3">
        <div className="relative flex flex-1 justify-between gap-2">
          {!failed && (
            <div className="glass flex rounded-full">
              {(['front', 'back'] as const).map((side) => (
                <button key={side} type="button" onClick={() => stage.face(side)}
                  className="h-11 rounded-full px-3.5 text-[14px] font-semibold text-ink capitalize focus-visible:outline-2 focus-visible:outline-accent">{side}</button>
              ))}
            </div>
          )}
          <button ref={layerButton} type="button" aria-expanded={menu} aria-controls={menu ? 'layer-menu' : undefined} onClick={() => setMenu(!menu)}
            className={tool}>
            <Layers size={18} aria-hidden="true" /> Layers
          </button>
        {menu && (
          <PopIn id="layer-menu" role="group" aria-label="Layers" onKeyDown={(e) => {
            if (e.key === 'Escape') { setMenu(false); layerButton.current?.focus() }
          }}
            className="glass-thick absolute top-14 right-0 z-20 w-64 rounded-[24px] p-1.5">
            {(Object.keys(LAYERS) as Layer[]).map((layer) => {
              const on = layers.includes(layer)
              const missing = (layer === 'fat' || layer === 'lean') && !estimate ? 'Needs weight and tape'
                : layer === 'changes' && !changes.length ? 'Needs two readings' : null
              return (
                <button key={layer} type="button" role="checkbox" aria-checked={on} onClick={() => toggle(layer)}
                  className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent">
                  <span className="flex-1">
                    <span className="block text-[15px] font-semibold text-ink">{LAYERS[layer]}</span>
                    {missing && <span className="block text-[12px] text-ink-muted">{missing}</span>}
                  </span>
                  <span aria-hidden="true" className={cn('flex h-6 w-6 items-center justify-center rounded-full border-[1.5px]',
                    on ? 'border-accent bg-accent text-accent-ink' : 'border-border-strong')}>
                    {on && <Check size={14} strokeWidth={3} />}
                  </span>
                </button>
              )
            })}
          </PopIn>
        )}
        </div>
      </div>

      <section aria-label="Today" className="px-1">
        <p className="stage-text text-[38px] leading-[1.04] font-semibold tracking-[-0.04em] text-balance text-ink split:text-[46px]">{line.title}</p>
        <p className="mt-2 text-[17px] text-ink-secondary">{line.detail}</p>
        <a href={bodyHref.training}
          className="mt-5 flex h-[60px] items-center justify-center gap-2.5 rounded-[22px] bg-accent text-[19px] font-bold tracking-tight text-accent-ink shadow-[0_14px_50px_-12px_var(--accent)] hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
          <Play size={20} fill="currentColor" aria-hidden="true" /> {open ? 'Continue workout' : 'Start workout'}
        </a>
        <div className="mt-5"><WeekMarks visits={visits} target={target} /></div>
        <p className="mt-2.5 text-[15px] text-ink-secondary" aria-live="polite">
          <b className="text-ink tabular-nums">{visits} of {target}</b> visits this week{visits >= target ? '. Goal reached!' : ''}
        </p>
        {failed && <p className="mt-2 text-[14px] text-ink-secondary">3D isn’t available on this device, so this is a picture. The muscle list below works the same.</p>}
      </section>

      <GettingStarted />

      <div className="px-1 empty:hidden">
      {(layers.includes('fat') || layers.includes('lean')) && estimate && (
        <p role="status" className="mt-3 text-[14px] text-ink-secondary">
          {layers.includes('fat') && <>Estimated body fat: <b>{Math.round(estimate.low)}–{Math.round(estimate.high)}%</b>. </>}
          {layers.includes('lean') && (
            <>Estimated lean mass: <b>about {Math.round(estimate.leanMass)} {estimate.unit}</b>, which includes bone and water.</>
          )}
        </p>
      )}
      {layers.includes('changes') && changes.length > 0 && !moved.length && (
        <p className="mt-3 text-[14px] text-ink-secondary">Your tape measurements haven’t changed since your first reading.</p>
      )}
      {layers.includes('changes') && moved.length > 0 && (
        <ul aria-label="Size changes since your first reading" className="mt-3 flex flex-wrap gap-2">
          {moved.map(({ site, change }) => (
            <li key={site} className="rounded-full bg-surface-2 px-3 py-1 text-[13px] font-semibold text-ink-secondary tabular-nums">
              {SITE_LABELS[site]} {change > 0 ? '+' : '−'}{tidy(Math.abs(change))} {lengthUnit}
            </li>
          ))}
        </ul>
      )}
      {layers.includes('recent') && (
        <p className="mt-3 text-[14px] text-ink-secondary">The orange glow is what you trained lately. It fades over three days.</p>
      )}
      </div>

      {profile && tapeDue(readings, profile, today) && (
        <a href={bodyHrefTo('body', 'tape')} className="glass mt-3 flex items-center gap-3 rounded-[26px] p-4">
          <Ruler size={22} className="shrink-0 text-accent" aria-hidden="true" />
          <span className="flex-1">
            <span className="block text-[16px] font-semibold text-ink">Tape measurements are due</span>
            <span className="block text-[14px] text-ink-secondary">First thing in the morning, before you eat, is most accurate.</span>
          </span>
          <ChevronRight size={18} className="text-ink-muted" aria-hidden="true" />
        </a>
      )}
      <SectionLabel action={Object.keys(highlight).length > 0 && (
        <span className="flex items-center gap-1.5 text-[13px] text-ink-secondary"><span className="size-2 rounded-full bg-accent" aria-hidden="true" /> In today’s plan</span>
      )}>Muscles</SectionLabel>
      <ul className="glass grid grid-cols-2 gap-x-1 rounded-[26px] p-1.5">
        {(Object.keys(MUSCLES) as Muscle[]).map((m) => (
          <li key={m}>
            <button type="button" onClick={() => setMuscle(m)}
              className="flex h-[66px] w-full items-center gap-3 rounded-[20px] p-1.5 text-left text-[15px] text-ink hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent">
              <img src={`/body/muscles/${model}/${m}.webp`} alt="" width={54} height={54} loading="lazy"
                className="size-[54px] shrink-0 rounded-2xl bg-holo-back" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-semibold">
                  {MUSCLES[m]}
                  {highlight[m] === 1 && <span className="size-2 shrink-0 rounded-full bg-accent"><span className="sr-only">, in today’s plan</span></span>}
                </span>
                {trained[m] && <span className="block text-[13px] text-ink-muted">{agoLabel(trained[m], now)}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {muscle && (
        <Sheet title={MUSCLES[muscle]} onClose={() => setMuscle(null)}>
          <MuscleExercises key={muscle} muscle={muscle} />
        </Sheet>
      )}
    </>
  )
}

const tool = 'glass flex h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 text-[14px] font-semibold text-ink focus-visible:outline-2 focus-visible:outline-accent'

const canHover = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches

/** Tap to open an exercise. With a mouse, hovering plays its video. */
function MuscleExercises({ muscle }: { muscle: Muscle }) {
  const [shown, setShown] = useState<{ id: string; pinned: boolean } | null>(null)
  const list = exercisesFor(muscle)
  const group = (title: string, exercises: Exercise[]) => exercises.length > 0 && (
    <section className="mt-3 first:mt-0">
      <h3 className="mb-1 text-[13px] font-semibold text-ink-muted">{title}</h3>
      <ul className="divide-y divide-border">
        {exercises.map((e) => {
          const isOpen = shown?.id === e.id
          return (
            <li key={e.id}
              onMouseEnter={() => canHover() && hasVideo(e.id) && !shown?.pinned && setShown({ id: e.id, pinned: false })}
              onMouseLeave={() => isOpen && !shown.pinned && setShown(null)}>
              <button type="button" aria-expanded={isOpen}
                onClick={() => setShown(isOpen && shown.pinned ? null : { id: e.id, pinned: true })}
                className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
                <span className="flex-1">
                  <span className="block text-[16px] font-semibold text-ink">{e.name}</span>
                  <span className="block text-[13px] text-ink-muted first-letter:uppercase">
                    {e.equipment}{e.firstChoice ? ' · Good first choice' : ''}
                  </span>
                </span>
                {hasVideo(e.id) && <span className="text-[13px] font-semibold text-accent">Video</span>}
              </button>
              {isOpen && (
                <div className="pb-4">
                  <ExerciseMedia exerciseId={e.id} />
                  <ExerciseSteps exerciseId={e.id} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
  return (
    <>
      {group('Main exercises', list.filter((e) => e.main.includes(muscle)))}
      {group('Also helps', list.filter((e) => !e.main.includes(muscle)))}
    </>
  )
}
