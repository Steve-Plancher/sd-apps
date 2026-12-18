import type { AuthError } from '@supabase/supabase-js'
import { Check, Eye, EyeOff, Mail } from 'lucide-react'
import { useState } from 'react'
import { AuthHeading, AuthScene, authField } from '@/components/auth/auth-scene'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { attemptLimit, isAuthRateLimited } from '@/lib/email-code'
import { remembersDevice, setRememberDevice, supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

type Mode = 'password' | 'link'
type Status =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'sent'; email: string }
  | { kind: 'error'; message: string }

const MODE_KEY = 'sdsb-signin-mode'
const METHODS = [
  { value: 'password', label: 'Password' },
  { value: 'link', label: 'Email link' },
] as const

/** Turn Supabase's auth errors into something you can act on. */
function explain(error: AuthError, mode: Mode): string {
  if (error.code === 'invalid_credentials') return 'That email and password don’t match.'
  if (isAuthRateLimited(error)) {
    return mode === 'link'
      ? 'Too many sign-in emails were sent recently. Wait about an hour, or sign in with your password instead.'
      : attemptLimit
  }
  if (error.code === 'otp_disabled' || error.message === 'Signups not allowed for otp') {
    return 'That email doesn’t have an SDSB account.'
  }
  return error.message
}

function initialMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'link' ? 'link' : 'password'
  } catch {
    return 'password'
  }
}

export function SignIn() {
  const [mode, setMode] = useState<Mode>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(remembersDevice)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [forgot, setForgot] = useState(false)

  function switchMode(next: Mode) {
    setMode(next)
    setStatus({ kind: 'idle' })
    try {
      localStorage.setItem(MODE_KEY, next)
    } catch {
      /* not remembered — fine */
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const address = email.trim()
    if (!address || (mode === 'password' && !password)) return
    setStatus({ kind: 'busy' })
    // Must be saved before the session is written, so it lands in the right store.
    setRememberDevice(remember)

    if (mode === 'password') {
      const { error } = await supabase.auth.signInWithPassword({ email: address, password })
      // On success the auth listener swaps this screen for the dashboard.
      if (error) setStatus({ kind: 'error', message: explain(error, mode) })
      return
    }

    // Sign-ups are disabled on the project, so this only ever signs in an
    // existing account; anyone else gets an error and no email.
    const { error } = await supabase.auth.signInWithOtp({
      email: address,
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
    })
    setStatus(error ? { kind: 'error', message: explain(error, mode) } : { kind: 'sent', email: address })
  }

  const busy = status.kind === 'busy'
  const canSubmit = email.trim() !== '' && (mode === 'link' || password !== '') && !busy

  if (forgot) return <ForgotPassword initialEmail={email} onBack={() => setForgot(false)} />

  return (
    <AuthScene brand focusBrand={status.kind !== 'sent'}>
      {status.kind === 'sent' ? (
        <div className="text-center" role="status">
          <Mail className="mx-auto text-accent" size={28} aria-hidden="true" />
          <AuthHeading as="h2" title="Check your email" className="mt-3 text-[17px] font-semibold text-ink" />
          <p className="mt-1.5 text-[14px] leading-relaxed text-ink-secondary">
            We sent a sign-in link to <span className="font-semibold text-ink">{status.email}</span>. Open it on
            this device to continue. It can take a minute, and may land in Junk.
          </p>
          <Button variant="ghost" size="sm" className="mt-4" onClick={() => setStatus({ kind: 'idle' })}>
            Back
          </Button>
        </div>
      ) : (
        <>
          <Segmented kind="tabs" label="Sign-in method" value={mode} options={METHODS} onChange={switchMode} className="mb-5" />

          <form onSubmit={submit} noValidate>
            <label htmlFor="email" className="block text-[13px] font-semibold text-ink-secondary">
              Email
            </label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={authField}
              placeholder="you@example.com"
            />

            {mode === 'password' && (
              <>
                <label htmlFor="password" className="mt-4 block text-[13px] font-semibold text-ink-secondary">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={cn(authField, 'pr-12')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1.5 right-1 flex size-11 items-center justify-center rounded-xl text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </>
            )}

            <label className="mt-4 flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border border-border-strong bg-surface-2 text-accent-ink peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/60"
              >
                {remember && <Check size={14} strokeWidth={3} />}
              </span>
              <span>
                <span className="block text-[15px] font-semibold text-ink">Remember this device</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-ink-muted">
                  Stay signed in until you sign out. Leave unticked on a shared computer.
                </span>
              </span>
            </label>

            {status.kind === 'error' && (
              <p className="mt-3 text-[13px] leading-snug text-critical" role="alert">
                {status.message}
              </p>
            )}

            <Button type="submit" variant="primary" className="mt-4 h-11 w-full text-[15px]" disabled={!canSubmit}>
              {mode === 'password'
                ? busy
                  ? 'Signing in…'
                  : 'Sign in'
                : busy
                  ? 'Sending…'
                  : 'Email me a sign-in link'}
            </Button>
          </form>
          {mode === 'password' && (
            <Button type="button" variant="ghost" size="sm" className="mt-1 w-full" disabled={busy} onClick={() => setForgot(true)}>
              Forgot password?
            </Button>
          )}
        </>
      )}
    </AuthScene>
  )
}

export function ForgotPassword({ initialEmail = '', onBack }: { initialEmail?: string; onBack: () => void }) {
  const [email, setEmail] = useState(initialEmail.trim())
  const [status, setStatus] = useState<'idle' | 'busy' | 'sent'>('idle')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const address = email.trim()
    if (!address || status !== 'idle') return
    setStatus('busy')
    try {
      await supabase.auth.resetPasswordForEmail(address)
    } catch {
      // Use the same reply for every outcome.
    } finally {
      setStatus('sent')
    }
  }

  return (
    <AuthScene>
      <AuthHeading title={status === 'sent' ? 'Check your email' : 'Forgot password'} />
      {status === 'sent' ? (
        <div className="mt-3 space-y-2 text-[15px] text-ink-secondary" role="status">
          <p>If that email has an account, a message is on its way.</p>
          <p>Wait about an hour before asking for another email.</p>
        </div>
      ) : (
        <form className="mt-4" onSubmit={submit}>
          <label htmlFor="reset-email" className="block text-[13px] font-semibold text-ink-secondary">Email</label>
          <input id="reset-email" type="email" inputMode="email" autoComplete="email" required
            value={email} onChange={(e) => setEmail(e.target.value)} className={authField} />
          <Button type="submit" variant="primary" className="mt-4 w-full" disabled={!email.trim() || status === 'busy'}>
            {status === 'busy' ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
      )}
      <Button type="button" variant="ghost" size="sm" className="mt-1 w-full" onClick={onBack}>Back</Button>
    </AuthScene>
  )
}
