import { CirclePlay, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { EXERCISE_BY_ID } from '@/body/data/exercises'
import media from '@/body/data/media.json'

type Media = { type: string; count?: number; author: string; license: string }
export const mediaFor = (exerciseId: string) => (media as Record<string, Media | undefined>)[exerciseId]
export const hasVideo = (exerciseId: string) => mediaFor(exerciseId)?.type === 'video'

/** The demonstration: wger's video, or its start and end pictures faded back and forth. */
export function ExerciseMedia({ exerciseId }: { exerciseId: string }) {
  const m = mediaFor(exerciseId)
  const name = EXERCISE_BY_ID[exerciseId]?.name ?? ''
  const [broken, setBroken] = useState(false)
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!m || broken) return null
  const src = `/body/exercises/${exerciseId}`
  return (
    <figure>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-surface-2">
        {m.type === 'video' ? (
          <video src={`${src}.mp4`} poster={`${src}.jpg`} autoPlay={!still} controls={still} muted loop playsInline
            onError={() => setBroken(true)} aria-label={`How to do: ${name}`} className="h-full w-full object-contain" />
        ) : (
          Array.from({ length: m.count ?? 1 }, (_, i) => (
            <img key={i} src={`${src}-${i}.webp`} alt={i === 0 ? `How to do: ${name}` : ''} onError={() => setBroken(true)}
              className={`absolute inset-0 h-full w-full object-contain ${i === 1 ? 'demo-fade' : ''}`} />
          ))
        )}
      </div>
      <figcaption className="mt-1 text-[12px] text-ink-muted">{m.author}, wger.de, {m.license}</figcaption>
    </figure>
  )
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
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto mb-0 max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-surface-1 p-0 text-ink backdrop:bg-black/50 sm:mb-auto sm:rounded-3xl">
      <div className="p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[20px] font-bold tracking-tight">{title}</h2>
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
