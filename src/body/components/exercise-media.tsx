import { CirclePlay } from 'lucide-react'
import * as m from 'motion/react-m'
import { useEffect, useRef, useState } from 'react'
import { EXERCISE_BY_ID } from '@/body/data/exercises'
import media from '@/body/data/media.json'
import { Sheet } from '@/components/ui/sheet'

export { Sheet }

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
