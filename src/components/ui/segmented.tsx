import { LayoutGroup } from 'motion/react'
import * as m from 'motion/react-m'
import { useId, type ReactNode } from 'react'
import { LAND } from '@/components/motion'
import { cn } from '@/lib/utils'

/** A row of choices with one marker that slides to the chosen one. `tabs` for views, `radios` for values. */
export function Segmented<T extends string>({ kind, label, value, options, onChange, className }: {
  kind: 'tabs' | 'radios'; label: string; value: T; onChange: (value: T) => void; className?: string
  options: readonly { value: T; label: string; icon?: ReactNode }[]
}) {
  const id = useId()
  return (
    <div role={kind === 'tabs' ? 'tablist' : 'radiogroup'} aria-label={label} className={cn('flex gap-1 rounded-[18px] bg-surface-2 p-1', className)}>
      <LayoutGroup id={id}>
        {options.map((o) => {
          const on = o.value === value
          return (
            <button key={o.value} type="button" role={kind === 'tabs' ? 'tab' : 'radio'} onClick={() => onChange(o.value)}
              aria-selected={kind === 'tabs' ? on : undefined} aria-checked={kind === 'radios' ? on : undefined}
              className={cn('relative flex h-11 flex-1 items-center justify-center rounded-[14px] px-2 text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-accent', on ? 'text-accent-ink' : 'text-ink-secondary hover:text-ink')}>
              {on && <m.span layoutId="chosen" aria-hidden="true" transition={LAND} className="absolute inset-0 bg-accent" style={{ borderRadius: 14 }} />}
              <span className="relative flex items-center gap-1.5">{o.icon}{o.label}</span>
            </button>
          )
        })}
      </LayoutGroup>
    </div>
  )
}
