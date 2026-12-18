import type { AuthError, SupabaseClient } from '@supabase/supabase-js'

type EmailCodeType = 'invite' | 'recovery'

export type EmailLink = { type: EmailCodeType | null; code: string | null }

export const isWelcomeHash = (hash: string) => hash === '#/welcome' || hash.startsWith('#/welcome/')

export function readEmailLink(location: Pick<Location, 'hash'>, history: Pick<History, 'state' | 'replaceState'>): EmailLink {
  const [, , kind, code, ...extra] = location.hash.split('/')
  const type = kind === 'invite' || kind === 'recovery' ? kind : null
  const clean = type ? `#/welcome/${type}` : '#/welcome'
  if (location.hash !== clean) history.replaceState(history.state, '', clean)
  const valid = type && code && code.length <= 200 && !/[^A-Za-z0-9_-]/.test(code) && extra.length === 0
  return { type, code: valid ? code : null }
}

export function isAuthRateLimited(error: AuthError) {
  return error.status === 429 || error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit'
}

export const attemptLimit = 'Too many attempts. Wait a few minutes, then try again.'
export const minimumPasswordLength = 10

export type PasswordStep =
  | { type: EmailCodeType; token_hash: string }
  | { type: EmailCodeType; userId: string; name?: string }

type PasswordResult =
  | { kind: 'expired' }
  | { kind: 'signed-in'; email?: string }
  | { kind: 'retry'; step: PasswordStep; message: string }
  | { kind: 'saved'; name?: string }

type EmailAuth = Pick<SupabaseClient['auth'], 'getSession' | 'verifyOtp' | 'updateUser'>

export async function saveEmailPassword(auth: EmailAuth, step: PasswordStep, password: string): Promise<PasswordResult> {
  const retry = (message: string): PasswordResult => ({ kind: 'retry', step, message })
  if (password.length < minimumPasswordLength) return retry('Use 10 characters or more.')

  try {
    if ('token_hash' in step) {
      const current = await auth.getSession()
      if (current.error) return retry('Couldn’t check your sign-in. Try again.')
      if (current.data.session) return { kind: 'signed-in', email: current.data.session.user.email }

      const { data, error } = await auth.verifyOtp(step)
      if (error) {
        if (isAuthRateLimited(error)) return retry(attemptLimit)
        if (error.code === 'otp_expired' || error.code === 'invite_not_found' ||
          (error.status && error.status >= 400 && error.status < 500)) return { kind: 'expired' }
        return retry('Couldn’t open this link. Try again.')
      }
      const user = data.session?.user
      if (!user) return { kind: 'expired' }
      const name: unknown = user.user_metadata?.name
      step = { type: step.type, userId: user.id, name: typeof name === 'string' ? name.trim() || undefined : undefined }
    }

    const current = await auth.getSession()
    if (current.error) return retry('Couldn’t check your sign-in. Try again.')
    if (current.data.session?.user.id !== step.userId) return { kind: 'expired' }

    const { error } = await auth.updateUser({ password })
    if (error) {
      if (isAuthRateLimited(error)) return retry(attemptLimit)
      if (error.code === 'same_password') return retry('Choose a password you haven’t used before.')
      if (error.code === 'weak_password') return retry('Choose a stronger password.')
      return retry('Couldn’t save your password. Try again.')
    }
    return { kind: 'saved', name: step.name }
  } catch {
    return retry('token_hash' in step ? 'Couldn’t open this link. Try again.' : 'Couldn’t save your password. Try again.')
  }
}
