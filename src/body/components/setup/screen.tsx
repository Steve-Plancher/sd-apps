import { ChevronLeft } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { panel } from '@/body/components/measure/fields'
import { PageTitle } from '@/body/shell'
import { PopIn } from '@/components/motion'
import { Button } from '@/components/ui/button'
import type { Step } from './draft'

type Props = {
  step: Step
  title: string
  number: number
  total: number
  slide: number
  back?: () => void
  submit: () => void
  primary: string
  alternate?: { label: string; run: () => void }
  disabled: boolean
  saving: boolean
  safetyNote: boolean
  error: string
  draftWarning: string
  children?: ReactNode
}

export function SetupScreen({ step, title, number, total, slide, back, submit, primary, alternate,
  disabled, saving, safetyNote, error, draftWarning, children }: Props) {
  const titleBox = useRef<HTMLDivElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const still = useReducedMotion()
  useLayoutEffect(() => {
    const heading = titleBox.current?.querySelector('h1')
    if (!heading) return
    heading.tabIndex = -1
    window.scrollTo({ top: 0, behavior: 'instant' })
    heading.focus({ preventScroll: true })
  }, [step, safetyNote])

  return (
    <div data-gap className="mx-auto w-full max-w-[25rem]" onKeyDown={(event) => {
      if (event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing || disabled || saving) return
      if (event.target instanceof Element && event.target.closest('button, input, select, textarea, a, dialog')) return
      event.preventDefault()
      form.current?.requestSubmit()
    }}>
      <div ref={titleBox} className="pointer-events-none! [&_h1]:outline-none">
        <PageTitle window="window" title={title} />
      </div>
      <PopIn key={step} initial={still ? false : { x: slide }} animate={{ x: 0 }} className={panel}>
        <form ref={form} noValidate onSubmit={(event) => { event.preventDefault(); if (!saving && !disabled) submit() }} aria-busy={saving}>
          <div className="mb-3 flex items-center gap-3">
            {back && <Button type="button" size="sm" className="-ml-2 px-2" disabled={saving} onClick={back}>
              <ChevronLeft size={18} aria-hidden="true" /> Back
            </Button>}
            <progress aria-label={`Step ${number} of ${total}`} value={number} max={total}
              className="block h-1.5 min-w-0 flex-1 appearance-none overflow-hidden rounded-full border-0 bg-surface-2 [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-surface-2 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-accent" />
          </div>
          <fieldset disabled={saving} className="min-w-0 space-y-3">
            {children}
          </fieldset>
          {error && <p role="alert" className="mt-3 text-[15px] font-semibold text-critical">{error}</p>}
          {draftWarning && <p role="status" className="mt-3 text-[14px] text-ink-secondary">{draftWarning}</p>}
          <div className="mt-4 flex flex-col gap-1.5">
            {alternate && <Button type="button" variant="outline" className="h-auto min-h-12 py-2" disabled={saving} onClick={alternate.run}>
              {alternate.label}
            </Button>}
            <Button type="submit" variant="primary" className="h-14 w-full" disabled={saving || disabled}>
              {saving ? 'Saving…' : primary}
            </Button>
          </div>
        </form>
      </PopIn>
    </div>
  )
}
