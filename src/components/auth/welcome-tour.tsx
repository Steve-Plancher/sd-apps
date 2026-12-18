import { useId, useLayoutEffect, useRef, useState } from 'react'
import { SdsbMark } from '@/components/brand/logo'
import { AppMotion } from '@/components/motion'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { InstallGuide } from './tour/install-guide'
import { BodyPreview, RingsPreview, SwitchPreview } from './tour/previews'

const screens = [
  { title: 'Welcome', text: 'Two apps in one. Tap the logo, top left, to switch.', Preview: SwitchPreview },
  { title: 'SDSB, for your mind', text: 'Make to-dos with reminders and track daily habits. Your growth rings fill as you tick.', Preview: RingsPreview },
  { title: 'SDBT, for your body', text: 'Track workouts, meals, sleep and measurements. It asks a few quick questions the first time.', Preview: BodyPreview },
  { title: 'Put it on your phone', text: null, Preview: InstallGuide },
] as const

export function WelcomeTour({ name, onDone }: { name?: string; onDone: () => void }) {
  const [step, setStep] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const headingId = useId()
  const displayName = name?.trim()
  const { title, text, Preview } = screens[step]
  const last = step === screens.length - 1

  useLayoutEffect(() => {
    heading.current?.focus()
  }, [step])

  return (
    <AppMotion>
      <div className="relative isolate min-h-dvh bg-surface-0 text-ink motion-reduce:[&_button]:transition-none">
        <div aria-hidden="true" className="stage-glow pointer-events-none absolute inset-0 -z-10" />
        <main className="mx-auto flex min-h-dvh w-full max-w-[58rem] flex-col px-4 pb-[max(env(safe-area-inset-bottom),1rem)] split:px-8">
          <header className="sticky top-0 z-10 mx-auto flex w-full max-w-[29rem] items-center justify-between gap-3 bg-surface-0/95 pt-[max(env(safe-area-inset-top),0.75rem)] pb-1 split:max-w-none">
            <div className="flex items-center gap-1.5 text-[15px] font-bold tracking-tight">
              <SdsbMark size={26} /> SD APPS
            </div>
            <Button type="button" size="sm" onClick={onDone}>Skip</Button>
          </header>

          <div className="flex flex-1 items-center py-3 split:py-8">
            <section aria-labelledby={headingId} className="glass-thick mx-auto grid w-full max-w-[29rem] gap-5 rounded-[26px] p-5 split:max-w-none split:grid-cols-2 split:gap-x-7 split:p-7">
              <div className="min-w-0 split:col-start-2 split:row-start-1 split:self-end">
                <div className="mb-3 flex items-center gap-1.5" role="img" aria-label={`Step ${step + 1} of ${screens.length}`}>
                  {screens.map((screen, index) => (
                    <span key={screen.title} className={cn('h-1.5 rounded-full', index === step ? 'w-6 bg-accent' : 'w-2.5 bg-border-strong')} />
                  ))}
                </div>
                <h1 key={step} id={headingId} ref={heading} tabIndex={-1}
                  className="scroll-mt-[calc(env(safe-area-inset-top)+4rem)] text-[36px] leading-[1.08] font-light tracking-[-0.05em] break-words outline-none split:text-[48px]">
                  {step === 0 && displayName ? `Hi ${displayName}` : title}
                </h1>
                {text && <p className="mt-3 text-[15px] leading-relaxed text-ink-secondary">{text}</p>}
              </div>

              <div className="min-w-0 split:col-start-1 split:row-span-2 split:row-start-1 split:self-center">
                <Preview />
              </div>

              <div className="flex flex-wrap justify-between gap-2 split:col-start-2 split:row-start-2 split:self-start">
                <Button type="button" variant="outline" disabled={step === 0} onClick={() => setStep(step - 1)}>
                  Back
                </Button>
                <Button type="button" variant="primary" onClick={last ? onDone : () => setStep(step + 1)}>
                  {last ? 'Open SD APPS' : 'Continue'}
                </Button>
              </div>
            </section>
          </div>
        </main>
      </div>
    </AppMotion>
  )
}
