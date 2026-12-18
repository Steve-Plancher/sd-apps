import { CirclePlay, X } from 'lucide-react'
import * as m from 'motion/react-m'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { EXERCISE_BY_ID } from '@/body/data/exercises'
import media from '@/body/data/media.json'
import { SheetIn } from '@/body/motion'

type Media = { type: string; count?: number; author: string; license: string }
export const mediaFor = (exerciseId: string) => Object.hasOwn(media, exerciseId) ? (media as Record<string, Media>)[exerciseId] : undefined
export const hasVideo = (exerciseId: string) => mediaFor(exerciseId)?.type === 'video'

/** The demonstration: wger's video, or its start and end pictures faded back and forth. */
export function ExerciseMedia({ exerciseId }: { exerciseId: string }) {
  return <Demonstration key={exerciseId} exerciseId={exerciseId} />
}

function Demonstration({ exerciseId }: { exerciseId: string }) {
  const demo = mediaFor(exerciseId)
  const name = EXERCISE_BY_ID[exerciseId]?.name ?? ''
  const [failed, setFailed] = useState<number[]>([])
  const frames = Array.from({ length: demo?.count ?? 1 }, (_, index) => index).filter((index) => !failed.includes(index))
  if (!demo || !frames.length) return null
  const src = `/body/exercises/${exerciseId}`
  return (
    <figure>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-surface-2">
        {demo.type === 'video' ? (
          <DemoVideo src={src} label={`How to do: ${name}`} onError={() => setFailed([0])} />
        ) : (
          frames.map((i, index) => (
            <DemoFrame key={i} fades={index === 1} src={`${src}-${i}.webp`} alt={index === 0 ? `How to do: ${name}` : ''}
              onError={() => setFailed((previous) => [...previous, i])} />
          ))
        )}
      </div>
      <figcaption className="mt-1 text-[12px] text-ink-muted">{demo.author}, wger.de, {demo.license}</figcaption>
    </figure>
  )
}

const FRAME = 'absolute inset-0 h-full w-full object-contain'

/** The end position fades in and back out over the start position once, then stays. */
function DemoFrame({ fades, ...image }: { fades: boolean; src: string; alt: string; onError: () => void }) {
  const [shown, setShown] = useState(false)
  if (!fades) return <img {...image} className={FRAME} />
  return <m.img {...image} className={`${FRAME} motion-reduce:hidden`} initial={{ opacity: 0 }}
    animate={{ opacity: shown ? 1 : [0, 0, 1, 1] }} onAnimationComplete={() => setShown(true)}
    transition={shown ? { duration: 0 } : { duration: 2.4, times: [0, 0.35, 0.65, 1], ease: 'easeInOut', repeat: 1, repeatType: 'reverse' }} />
}

function DemoVideo({ src, label, onError }: { src: string; label: string; onError: () => void }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current!
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pause = () => { if (reduced.matches) video.pause() }
    if (!reduced.matches) void video.play().catch(() => {})
    reduced.addEventListener('change', pause)
    return () => reduced.removeEventListener('change', pause)
  }, [])
  return <video ref={ref} src={`${src}.mp4`} poster={`${src}.jpg`} controls muted loop playsInline onError={onError}
    aria-label={label} className="h-full w-full object-contain" />
}

/** "Watch how" button; renders nothing without a video. Opens the video and the written steps. */
export function WatchHow({ exerciseId }: { exerciseId: string }) {
  const [open, setOpen] = useState(false)
  const name = EXERCISE_BY_ID[exerciseId]?.name
  if (!hasVideo(exerciseId)) return null
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Watch how to do: ${name}`}
        className="inline-flex h-11 items-center gap-1.5 rounded-xl px-2 text-[15px] font-semibold text-accent">
        <CirclePlay size={18} aria-hidden="true" /> Watch how
      </button>
      {open && (
        <Sheet title={name ?? ''} onClose={() => setOpen(false)}>
          <ExerciseMedia exerciseId={exerciseId} />
          <ExerciseSteps exerciseId={exerciseId} />
        </Sheet>
      )}
    </>
  )
}

export function ExerciseSteps({ exerciseId }: { exerciseId: string }) {
  return (
    <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[15px] text-ink-secondary">
      {EXERCISE_BY_ID[exerciseId]?.steps.map((s) => <li key={s}>{s}</li>)}
    </ol>
  )
}

/** A panel over the page. Escape, the backdrop and the X close it; focus returns to where it was. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const backdrop = useRef(false)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <SheetIn ref={ref} onAway={onClose} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose() }}
      onPointerDown={(e) => { backdrop.current = e.target === e.currentTarget }}
      onClick={(e) => { if (backdrop.current && e.target === e.currentTarget) onClose() }}
      className="m-auto mb-0 max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[32px] glass-thick p-0 text-ink backdrop:bg-[color-mix(in_srgb,var(--holo-back)_calc(var(--dim,0.62)*100%),transparent)] split:mb-auto split:rounded-[32px]">
      <div className="p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-[20px] font-bold tracking-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close"
            className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:bg-surface-2">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </SheetIn>
  )
}
