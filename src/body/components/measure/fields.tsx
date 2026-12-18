import { ChevronLeft } from 'lucide-react'
import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { Sheet } from '@/body/components/exercise-media'
import { TapePlacement } from '@/body/components/measure/tape-placement'
import { HOW_TO, SITE_LABELS, decimal, plausible, positive } from '@/body/lib/measure'
import type { Profile, Reading, TapeSite } from '@/body/types'

export const panel = 'glass rounded-[26px] p-4 split:p-5'
export const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
export const control = `block min-h-11 w-full min-w-0 rounded-xl border border-border-strong bg-surface-2 px-3 py-2 text-base text-ink ${focus}`
export const primary = `inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-4 py-2 text-base font-semibold text-accent-ink hover:bg-accent-hover ${focus}`
export const secondary = `inline-flex min-h-11 items-center justify-center gap-1 rounded-xl px-3 py-2 text-[15px] font-semibold text-accent hover:bg-surface-2 ${focus}`

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className={`${secondary} glass mb-2 ml-1 rounded-full pr-4`}>
      <ChevronLeft size={19} aria-hidden="true" />
      {children}
    </a>
  )
}

type InputProps = Omit<ComponentProps<'input'>, 'id' | 'className'> & {
  label: string
  warning?: string | null
  help?: (fieldId: string) => ReactNode
}

export function Field({ label, warning, help, ...props }: InputProps) {
  const id = useId()
  const hint = `${id}-hint`
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-1">
        <label htmlFor={id} className="block py-1 text-[14px] font-semibold text-ink-secondary">{label}</label>
        {help?.(id)}
      </div>
      <input {...props} id={id} aria-describedby={warning ? hint : undefined} className={control} />
      <p id={hint} aria-live="polite" className="text-[14px] text-ink-secondary">{warning}</p>
    </div>
  )
}

type SelectProps<T extends string> = {
  label: string
  value: T
  onChange: (value: T) => void
  children: ReactNode
}

export function SelectField<T extends string>({ label, value, onChange, children }: SelectProps<T>) {
  return (
    <label className="block min-w-0">
      <span className="block py-1 text-[14px] font-semibold text-ink-secondary">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value as T)} className={control}>
        {children}
      </select>
    </label>
  )
}

export function TapeHelp({ site, model, fieldId }: { site: TapeSite; model: Profile['bodyModel']; fieldId?: string }) {
  const [open, setOpen] = useState(false)
  const label = SITE_LABELS[site]

  function close() {
    setOpen(false)
    if (fieldId) requestAnimationFrame(() => document.getElementById(fieldId)?.focus())
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`How to measure: ${label}`}
        className={`${secondary} px-2`}>
        How to measure
      </button>
      {open && (
        <Sheet title={`How to measure ${label.toLowerCase()}`} onClose={close}>
          <img src={`/body/measure/${site}.jpg`} alt={`Tape placement for measuring ${label.toLowerCase()}`}
            className="mx-auto max-h-[42dvh] rounded-xl object-contain" />
          {model === 'female' && (
            <p className="mt-3 text-[15px] text-ink-secondary">
              The photo shows a man.{site === 'waist' && ' For your waist, follow the steps below.'}
            </p>
          )}
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[15px] text-ink-secondary">
            {HOW_TO[site](model).map((step) => <li key={step}>{step}</li>)}
          </ol>
          <TapePlacement site={site} model={model} />
        </Sheet>
      )}
    </>
  )
}

export function MeasurementField({ site, unit, model, value, onChange, onBlur }: {
  site: Reading['site']
  unit: Reading['unit']
  model: Profile['bodyModel']
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
}) {
  const number = decimal(value)
  return (
    <Field
      label={`${SITE_LABELS[site]} (${unit})`}
      inputMode="decimal"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      warning={positive(number) ? plausible(site, number, unit) : null}
      help={site === 'weight' ? undefined : (fieldId) => <TapeHelp site={site} model={model} fieldId={fieldId} />}
    />
  )
}
