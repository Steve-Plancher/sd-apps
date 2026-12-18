import { CirclePlay, X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { EXERCISE_BY_ID } from '@/body/data/exercises'
import media from '@/body/data/media.json'

type Media = { type: string; count?: number; author: string; license: string }
export const mediaFor = (exerciseId: string) => Object.hasOwn(media, exerciseId) ? (media as Record<string, Media>)[exerciseId] : undefined
export const hasVideo = (exerciseId: string) => mediaFor(exerciseId)?.type === 'video'

/** The demonstration: wger's video, or its start and end pictures faded back and forth. */
export function ExerciseMedia({ exerciseId }: { exerciseId: string }) {
  return <Demonstration key={exerciseId} exerciseId={exerciseId} />
}

function Demonstration({ exerciseId }: { exerciseId: string }) {
  const m = mediaFor(exerciseId)
  const name = EXERCISE_BY_ID[exerciseId]?.name ?? ''
  const [failed, setFailed] = useState<number[]>([])
  const frames = Array.from({ length: m?.count ?? 1 }, (_, index) => index).filter((index) => !failed.includes(index))
  if (!m || !frames.length) return null
  const src = `/body/exercises/${exerciseId}`
  return (
    <figure>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-surface-2">
        {m.type === 'video' ? (
          <DemoVideo src={src} label={`How to do: ${name}`} onError={() => setFailed([0])} />
        ) : (
          frames.map((i, index) => (
            <img key={i} src={`${src}-${i}.webp`} alt={index === 0 ? `How to do: ${name}` : ''}
              onError={() => setFailed((previous) => [...previous, i])}
              style={{ animationIterationCount: 2 }}
              className={`absolute inset-0 h-full w-full object-contain ${index === 1 ? 'demo-fade motion-reduce:hidden' : ''}`} />
          ))
        )}
      </div>
      <figcaption className="mt-1 text-[12px] text-ink-muted">{m.author}, wger.de, {m.license}</figcaption>
    </figure>
  )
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
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose() }}
      onPointerDown={(e) => { backdrop.current = e.target === e.currentTarget }}
      onClick={(e) => { if (backdrop.current && e.target === e.currentTarget) onClose() }}
      className="m-auto mb-0 max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-surface-1 p-0 text-ink backdrop:bg-holo-back/50 sm:mb-auto sm:rounded-3xl">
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
    </dialog>
  )
}
