import { useEffect } from 'react'
import { PopIn } from '@/components/motion'
import type { Toast as ToastData } from '@/hooks/use-brain'

/** Brief confirmation above the tab bar, with an optional Undo. */
export function Toast({ toast, onDismiss }: { toast: ToastData | null; onDismiss: () => void }) {
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(onDismiss, 6000)
    return () => window.clearTimeout(timer)
  }, [toast, onDismiss])

  if (!toast) return null

  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+6.25rem)] z-50 flex justify-center px-4 split:bottom-6"
    >
      <PopIn className="flex max-w-sm items-center gap-3 glass-thick rounded-full py-1.5 pr-1.5 pl-5">
        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">{toast.message}</span>
        {toast.undo && (
          <button
            type="button"
            onClick={toast.undo}
            className="shrink-0 rounded-full min-h-11 px-4 text-[15px] font-bold text-accent hover:bg-surface-2"
          >
            Undo
          </button>
        )}
      </PopIn>
    </div>
  )
}
