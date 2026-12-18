import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { RingsStage } from '@/brain/stage'
import { SdsbMark } from '@/components/brand/logo'
import { AppMotion } from '@/components/motion'
import { useRoom } from '@/lib/room'

export const authField =
  'mt-1.5 h-11 w-full rounded-xl border border-border bg-surface-2 px-3.5 text-[16px] text-ink placeholder:text-ink-muted focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-accent/60'

export function AuthHeading({ title, as: Heading = 'h1', focus = true, className = 'text-[30px] leading-tight font-semibold tracking-tight text-ink' }: {
  title: string; as?: 'h1' | 'h2'; focus?: boolean; className?: string
}) {
  const ref = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    if (focus) ref.current?.focus()
  }, [title, focus])
  return <Heading ref={ref} tabIndex={-1} className={className}>{title}</Heading>
}

export function AuthScene({ children, brand = false, focusBrand = true }: {
  children: ReactNode; brand?: boolean; focusBrand?: boolean
}) {
  useRoom('tall')

  return (
    <AppMotion>
      <div className="relative min-h-dvh bg-surface-0">
        <div aria-hidden="true" className="pointer-events-none"><RingsStage /></div>
        <main className="relative z-10 flex min-h-dvh flex-col justify-end px-4 pt-[max(env(safe-area-inset-top),1.25rem)] pb-[max(env(safe-area-inset-bottom),1.25rem)] split:ml-[46%] split:justify-center split:px-6">
          <div className="mx-auto w-full max-w-[26rem]">
            {brand && (
              <div className="mb-4 flex items-center justify-center gap-3 split:justify-start split:px-1">
                <SdsbMark size={40} className="shrink-0" />
                <div>
                  <AuthHeading title="SDSB" focus={focusBrand} className="stage-text text-[30px] leading-tight font-semibold tracking-tight text-ink" />
                  <p className="stage-text text-[15px] text-ink-secondary">Steve Digital Second Brain</p>
                </div>
              </div>
            )}
            <div className="glass-thick rounded-[26px] p-5 split:p-6">
              {children}
            </div>
          </div>
        </main>
      </div>
    </AppMotion>
  )
}
