import { AuthApiError, type Session, type User } from '@supabase/supabase-js'
import { readEmailLink, saveEmailPassword, type PasswordStep } from '@/lib/email-code'
import { check } from './check'

function open(hash: string, clean: string) {
  const location = { hash }
  const state = { kept: true }
  let replaced = 0
  let keptState = true
  const link = readEmailLink(location, {
    state,
    replaceState(data, _, url) {
      replaced++
      keptState = data === state
      location.hash = String(url)
    },
  })
  check('only the safe address stays in history, with its existing state',
    location.hash === clean && keptState && replaced === Number(hash !== clean))
  return link
}

const token = 'Test_code-123'
for (const type of ['invite', 'recovery'] as const) {
  const link = open(`#/welcome/${type}/${token}`, `#/welcome/${type}`)
  check(`${type} captures the code in memory`, link.type === type && link.code === token)
}
const longest = 'x'.repeat(200)
check('accepts 200 characters', open(`#/welcome/invite/${longest}`, '#/welcome/invite').code === longest)
for (const code of ['', 'a/b', 'abc%2D', 'abc\n', 'abc?extra', 'abc&access_token=other', `${longest}x`]) {
  check('bad codes expire', open(`#/welcome/recovery/${code}`, '#/welcome/recovery').code === null)
}
check('unknown types expire', open(`#/welcome/email/${token}`, '#/welcome'), { type: null, code: null })
check('reloading cannot recover the code', open('#/welcome/invite', '#/welcome/invite'), { type: 'invite', code: null })

const user: User = { id: 'one', aud: 'authenticated', app_metadata: {}, user_metadata: { name: 'Alex' }, created_at: '' }
const verified: Session = { user, token_type: 'bearer', access_token: 'test', refresh_token: 'test', expires_in: 60 }
let session: Session | null = null
let verifyError: AuthApiError | null = null
let saveError: AuthApiError | null = null
let verifies = 0
let saves = 0
let lastType: string | undefined
const password = 'a test password'
const invite: PasswordStep = { type: 'invite', token_hash: token }
const auth: Parameters<typeof saveEmailPassword>[0] = {
  async getSession() { return { data: { session }, error: null } },
  async verifyOtp(args) {
    verifies++
    lastType = args.type
    check('verification receives the code hash', 'token_hash' in args && args.token_hash === token)
    check('verification runs before the first save', saves === 0)
    if (verifyError) return { data: { session: null, user: null }, error: verifyError }
    session = verified
    return { data: { session, user }, error: null }
  },
  async updateUser(args) {
    saves++
    check('save sends only the new password', Object.keys(args).length === 1 && args.password === password)
    if (saveError) return { data: { user: null }, error: saveError }
    return { data: { user }, error: null }
  },
}

check('short passwords do not use the code', (await saveEmailPassword(auth, invite, 'short')).kind === 'retry' && verifies === 0)
session = verified
check('an existing sign-in prevents verification', (await saveEmailPassword(auth, invite, password)).kind === 'signed-in' && verifies === 0)
session = null
verifyError = new AuthApiError('Expired', 403, 'otp_expired')
check('expired codes cannot change a password', (await saveEmailPassword(auth, invite, password)).kind === 'expired' && saves === 0)

verifyError = null
saveError = new AuthApiError('Could not save', 503, undefined)
const retry = await saveEmailPassword(auth, invite, password)
check('invite verification leads to a save', [lastType, verifies, saves], ['invite', 2, 1])
check('a failed save keeps the verified account and its name', retry.kind === 'retry' && !('token_hash' in retry.step) && retry.step.name === 'Alex')
if (retry.kind === 'retry') {
  session = { ...verified, user: { ...user, id: 'two' } }
  check('a different account cannot receive the password', (await saveEmailPassword(auth, retry.step, password)).kind === 'expired' && saves === 1)
  session = verified
  saveError = null
  check('a retry only saves the password', (await saveEmailPassword(auth, retry.step, password)).kind === 'saved' && verifies === 2 && saves === 2)
}

session = null
saves = 0
check('recovery uses the recovery type and saves the password',
  (await saveEmailPassword(auth, { type: 'recovery', token_hash: token }, password)).kind === 'saved' && lastType === 'recovery' && saves === 1)
