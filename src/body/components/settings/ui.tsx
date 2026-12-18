import { Check, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

export const card = 'overflow-hidden rounded-2xl border border-border bg-surface-1'
export const note = 'mt-2 px-4 text-[13px] text-ink-muted'
export const field =
  'h-11 w-full rounded-xl border border-border bg-surface-0 px-3 text-[16px] text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60'
export const primary =
  'flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-[16px] font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50'
export const quiet =
  'flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold text-accent hover:bg-surface-2 disabled:opacity-50'

export function LinkRow({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <a href={href} className="flex min-h-[52px] items-center gap-3 px-4 text-[16px] text-ink">
      <span className="text-accent" aria-hidden="true">{icon}</span>
      <span className="flex-1">{children}</span>
      <ChevronRight size={18} className="text-ink-muted" aria-hidden="true" />
    </a>
  )
}

export function CheckRow({ label, on, onChange, disabled }: { label: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <label className="flex min-h-[52px] cursor-pointer items-center gap-3 px-4">
      <span className="flex-1 text-[16px] text-ink">{label}</span>
      <input type="checkbox" checked={on} onChange={(event) => onChange(event.target.checked)} disabled={disabled} className="peer sr-only" />
      <span aria-hidden="true"
        className="flex h-[26px] w-[26px] items-center justify-center rounded-full border-[1.5px] border-border-strong text-accent-ink peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/60 peer-disabled:opacity-50">
        {on && <Check size={15} strokeWidth={3} />}
      </span>
    </label>
  )
}
