import { AuthHeading } from '@/components/auth/auth-scene'
import { Button } from '@/components/ui/button'

// The welcome flow can finish while the full tour is being built.
export function WelcomeTour({ name, onDone }: { name?: string; onDone: () => void }) {
  return (
    <>
      <AuthHeading title={name ? `Hi, ${name}` : 'You’re in'} className="wrap-anywhere text-[30px] leading-tight font-semibold tracking-tight text-ink" />
      <Button type="button" variant="primary" className="mt-4 w-full" onClick={onDone}>Continue</Button>
    </>
  )
}
