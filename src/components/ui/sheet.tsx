import { X } from 'lucide-react'
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { SheetIn } from '@/components/motion'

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
      className="m-auto mb-0 max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[32px] glass-thick p-0 text-ink backdrop:bg-[color-mix(in_srgb,var(--backdrop)_calc(var(--dim,0.62)*100%),transparent)] split:mb-auto split:rounded-[32px]">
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
