import { asObject, checkInput, checkMeal, checkRoutine, type AiInput } from './checks.ts'
import { completionFor } from './prompts.ts'
import { BodyError, MODEL_RESPONSE_BYTES, readJson, readText } from './http.ts'

const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN')
const authUrl = Deno.env.get('SUPABASE_URL')?.replace(/\/+$/, '')
const authKey = Deno.env.get('SUPABASE_ANON_KEY')
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
// Body's own API. The lock lives in Body's database, never in Brain's.
const bodyApi = Deno.env.get('BODY_API_INTERNAL_URL')?.replace(/\/+$/, '')
const localUrl = Deno.env.get('LOCAL_AI_URL')?.replace(/\/+$/, '')
const model = Deno.env.get('LOCAL_AI_MODEL')?.trim() || 'nemotron-3.5-bolt:e4b-64k'

async function signedInUser(authorization: string): Promise<string | null> {
  const response = await fetch(`${authUrl}/auth/v1/user`, {
    headers: { apikey: authKey!, Authorization: authorization },
    redirect: 'error',
    signal: AbortSignal.timeout(5_000),
  })
  if (response.status === 401 || response.status === 403) return null
  if (!response.ok) throw new Error('Auth unavailable')
  const user = asObject(await response.json())
  return typeof user.id === 'string' && user.id && user.is_anonymous !== true ? user.id : null
}

async function lease(action: 'claim' | 'release', userId: string, leaseId: string): Promise<boolean> {
  const response = await fetch(`${bodyApi}/rpc/${action}_body_ai_lease`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ caller: userId, lease_id: leaseId }),
    redirect: 'error',
    signal: AbortSignal.timeout(5_000),
  })
  if (!response.ok) throw new Error('Could not update AI lease')
  return action === 'release' || await response.json() === true
}

Deno.serve(async (req) => {
  const headers = new Headers({ Vary: 'Origin', 'Cache-Control': 'no-store' })
  const json = (body: unknown, status = 200) => {
    headers.set('Content-Type', 'application/json')
    return new Response(JSON.stringify(body), { status, headers })
  }
  const origin = req.headers.get('Origin')
  if (!allowedOrigin || (origin !== null && origin !== allowedOrigin)) return json({ error: 'Origin unavailable' }, 403)
  if (origin === allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', allowedOrigin)
    headers.set('Access-Control-Allow-Headers', 'authorization, content-type')
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
  }
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  if (!authUrl || !authKey || !serviceKey || !bodyApi || !localUrl) return json({ error: 'AI unavailable' }, 502)

  const authorization = req.headers.get('Authorization')
  if (!authorization || !/^Bearer [^\s]+$/i.test(authorization)) return json({ error: 'Sign in first' }, 401)

  let userId: string | null
  try {
    userId = await signedInUser(authorization)
  } catch {
    return json({ error: 'Sign-in check unavailable' }, 502)
  }
  if (!userId) return json({ error: 'Sign in first' }, 401)

  let input: AiInput
  try {
    input = checkInput(await readJson(req))
  } catch (error) {
    return json({ error: 'Invalid request' }, error instanceof BodyError ? error.status : 400)
  }

  const { body, exerciseIds } = completionFor(input, model)
  const leaseId = crypto.randomUUID()
  try {
    if (!await lease('claim', userId, leaseId)) return json({ error: 'One request is already running' }, 429)
  } catch {
    return json({ error: 'AI unavailable' }, 502)
  }

  let localRequestFinished = false
  try {
    const deadline = AbortSignal.timeout(80_000)
    const response = await fetch(`${localUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: deadline,
    })
    if (!response.ok) {
      localRequestFinished = true
      await response.body?.cancel().catch(() => {})
      const busy = response.status === 429 || response.status === 503
      return json({ error: 'AI unavailable' }, busy ? 503 : 502)
    }

    const raw = await readText(response, MODEL_RESPONSE_BYTES, deadline)
    localRequestFinished = true
    try {
      const content = JSON.parse(raw)?.choices?.[0]?.message?.content
      if (typeof content !== 'string') throw new Error('Invalid completion')
      const answer: unknown = JSON.parse(content)
      return json(input.action === 'meal' ? checkMeal(answer) : checkRoutine(answer, exerciseIds))
    } catch {
      return json({ error: 'Invalid AI answer' }, 422)
    }
  } catch {
    return json({ error: 'AI unavailable' }, 502)
  } finally {
    // After a transport failure the model may still be running. Let the lease expire.
    if (localRequestFinished) await lease('release', userId, leaseId).catch(() => {})
  }
})
