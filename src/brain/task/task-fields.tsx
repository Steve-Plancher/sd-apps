import { Check, type LucideIcon } from 'lucide-react'
import { AnimatePresence, useIsPresent, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import type { ReactNode } from 'react'
import { LAND } from '@/components/motion'
import { cn } from '@/lib/utils'

export function TaskToggle({ label, icon: Icon, checked, onChange }: {
  label: string
  icon: LucideIcon
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <Icon size={20} className={checked ? 'text-accent' : 'text-ink-muted'} aria-hidden="true" />
      <span className="flex-1 text-[16px] font-semibold text-ink">{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true"
        className={cn('flex size-[26px] shrink-0 items-center justify-center rounded-md border-[1.5px] border-border-strong text-accent-ink',
          'peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/60 motion-safe:transition-colors')}>
        {checked && <Check size={15} strokeWidth={3} />}
      </span>
    </label>
  )
}

export function TaskReveal({ open, children }: { open: boolean; children: ReactNode }) {
  const still = useReducedMotion()
  if (still) return open ? children : null
  return <AnimatePresence initial={false}>{open && <RevealBody>{children}</RevealBody>}</AnimatePresence>
}

function RevealBody({ children }: { children: ReactNode }) {
  const present = useIsPresent()
  return (
    <m.div inert={!present} className="overflow-clip" initial={{ height: 0 }}
      animate={{ height: 'auto' }} exit={{ height: 0 }} transition={LAND}>
      {children}
    </m.div>
  )
}
