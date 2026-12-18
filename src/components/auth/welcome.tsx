import type { Session } from '@supabase/supabase-js'
import { Check, Eye, EyeOff } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { AuthHeading, AuthScene, authField } from '@/components/auth/auth-scene'
import { ForgotPassword } from '@/components/auth/sign-in'
import { WelcomeTour } from '@/components/auth/welcome-tour'
import { Button } from '@/components/ui/button'
import { minimumPasswordLength, saveEmailPassword, type EmailLink, type PasswordStep } from '@/lib/email-code'
import { signOut } from '@/lib/sign-out'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

export function Welcome({ link, session, onDone }: { link: EmailLink; session: Session | null; onDone: () => void }) {
  const [step, setStep] = useState<PasswordStep | null>(() =>
    link.type && link.code ? { type: link.type, token_hash: link.code } : null)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [accountNotice, setAccountNotice] = useState<{ email?: string } | null>(null)
  const [tour, setTour] = useState<{ name?: string } | null>(null)
  const [forgot, setForgot] = useState(false)
  const active = useRef(false)

  useLayoutEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  const account = step && 'token_hash' in step ? (busy ? accountNotice : session?.user ?? accountNotice) : null
  const longEnough = password.length >= minimumPasswordLength
  const title = link.type === 'invite' ? 'Welcome to SD APPS' : 'Choose a new password'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!step || account || busy || !longEnough) return
    setBusy(true)
    setError('')
    const result = await saveEmailPassword(supabase.auth, step, password)
    if (!active.current) return
    if (result.kind === 'saved' && link.type === 'recovery') {
      onDone()
      return
    }

    setBusy(false)
    switch (result.kind) {
      case 'signed-in':
        setAccountNotice({ email: result.email })
        setPassword('')
        setShowPassword(false)
        break
      case 'expired':
        setStep(null)
        setPassword('')
        break
      case 'retry':
        setStep(result.step)
        setError(result.message)
        break
      case 'saved':
        setPassword('')
        setStep(null)
        setTour({ name: result.name })
        break
    }
  }

  async function signOutAndContinue() {
    if (!account || busy) return
    setAccountNotice(account)
    setPassword('')
    setShowPassword(false)
    setBusy(true)
    setError('')
    try {
      await signOut()
      const { data, error } = await supabase.auth.getSession()
      if (error || data.session) throw new Error('Still signed in')
      setAccountNotice(null)
    } catch {
      setError('Couldn’t sign out. Try again.')
    } finally {
      setBusy(false)
    }
  }

  if (forgot) return <ForgotPassword onBack={() => setForgot(false)} />
  if (tour) return <AuthScene><WelcomeTour name={tour.name} onDone={onDone} /></AuthScene>

  return (
    <AuthScene>
      {!step ? (
        <>
          <AuthHeading title="This link has run out." />
          {link.type === 'invite' && <p className="mt-3 text-[15px] text-ink-secondary">Ask the person who invited you for a new one.</p>}
          {link.type === 'recovery' && (
            <Button type="button" variant="primary" className="mt-4 w-full" onClick={() => setForgot(true)}>Forgot password?</Button>
          )}
        </>
      ) : account ? (
        <>
          <AuthHeading key="account" title={title} />
          <p className="mt-3 wrap-anywhere text-[15px] text-ink-secondary">
            {account.email ? <>Signed in as {account.email}.</> : 'You’re already signed in.'}
          </p>
          <Button type="button" variant="primary" className="mt-4 w-full" onClick={onDone} disabled={busy}>Stay signed in</Button>
          <Button type="button" variant="ghost" className="mt-1 w-full" onClick={signOutAndContinue} disabled={busy}>
            {busy ? 'Signing out…' : 'Sign out and continue'}
          </Button>
        </>
      ) : (
        <>
          <AuthHeading key="password" title={title} />
          {step.type === 'invite' && 'name' in step && step.name && (
            <p className="mt-3 wrap-anywhere text-[15px] text-ink-secondary">Hi, {step.name}.</p>
          )}
          <form className="mt-4" onSubmit={submit}>
            <label htmlFor="welcome-password" className="block text-[13px] font-semibold text-ink-secondary">New password</label>
            <div className="relative">
              <input id="welcome-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password"
                minLength={minimumPasswordLength} required readOnly={busy} aria-describedby="password-length"
                value={password} onChange={(e) => setPassword(e.target.value)} className={cn(authField, 'pr-12')} />
              <button type="button" onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1.5 right-1 flex size-11 items-center justify-center rounded-xl text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            <p id="password-length" aria-live="polite" className="mt-2 flex items-center gap-1.5 text-[13px] text-ink-secondary">
              {longEnough && <Check size={15} className="text-accent" aria-hidden="true" />}
              10 characters or more{longEnough && <span className="sr-only">. Length met.</span>}
            </p>
            <Button type="submit" variant="primary" className="mt-4 w-full" disabled={!longEnough || busy}>
              {busy ? 'Saving…' : 'Save password'}
            </Button>
          </form>
        </>
      )}
      {error && <p className="mt-3 text-[13px] text-critical" role="alert">{error}</p>}
    </AuthScene>
  )
}
