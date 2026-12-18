import { EXERCISES } from '@/body/data/exercises'
import type { FoodItem, Rec, Routine } from '@/body/types'
import { checkMeal, checkRoutine } from '../../../supabase/functions/body-ai/checks'

const MESSAGES = {
  off: 'The AI isn’t connected yet.',
  offline: 'The AI is offline right now. You can try again later.',
  busy: 'The AI is busy right now. Give it a moment and try again.',
  bad_answer: 'The AI didn’t return an answer we could use.',
}

export class AiError extends Error {
  readonly kind: keyof typeof MESSAGES

  constructor(kind: AiError['kind'], message = MESSAGES[kind]) {
    super(message)
    this.name = 'AiError'
    this.kind = kind
  }
}

const url = import.meta.env?.VITE_BODY_AI_URL?.trim()
const exerciseIds = new Set(EXERCISES.map(({ id }) => id))
export const AI_WAKE_MS = 5_000
export type GetToken = () => Promise<string>
type MealInput = { text?: string; photo?: string | null }
type RoutineInput = { goal: string; note: string; weeklyVisits: number; equipment: readonly string[]; age: number; safetyFlag: boolean }

export const aiConfigured = (): boolean => Boolean(url)

export function validateMeal(value: unknown): FoodItem[] {
  try {
    return checkMeal(Array.isArray(value) ? { items: value } : value).items.map((item) => ({ ...item, estimated: true }))
  } catch {
    throw new AiError('bad_answer')
  }
}

export function validateRoutine(value: unknown, equipment?: readonly string[]): Routine {
  try {
    const allowed = equipment ? new Set(EXERCISES.filter((exercise) =>
      equipment.length ? equipment.includes(exercise.equipment) : exercise.equipment === 'bodyweight').map(({ id }) => id)) : exerciseIds
    return { ...checkRoutine(value, allowed), source: 'ai', active: false }
  } catch {
    throw new AiError('bad_answer')
  }
}

export async function installRoutine(draft: Routine, id: string, previous: readonly Rec<'routine'>[],
  save: (id: string, routine: Routine) => Promise<boolean>,
): Promise<boolean> {
  if (!await save(id, { ...draft, active: true })) return false
  for (const routine of previous) if (!await save(routine.id, { ...routine, active: false })) return false
  return true
}

async function request(input: object, getToken: GetToken, signal: AbortSignal): Promise<unknown> {
  signal.throwIfAborted()
  if (!url) throw new AiError('off')

  const controller = new AbortController()
  const cancel = () => controller.abort(signal.reason)
  signal.addEventListener('abort', cancel, { once: true })
  const timeout = setTimeout(() => controller.abort(new AiError('offline', 'The AI is taking a while. Try again later.')), 90_000)

  let rejectOnAbort: () => void
  const aborted = new Promise<never>((_, reject) => {
    rejectOnAbort = () => reject(controller.signal.reason)
    controller.signal.addEventListener('abort', rejectOnAbort, { once: true })
  })

  try {
    const token = await Promise.race([getToken(), aborted])
    if (!token) throw new AiError('offline', 'Sign in again to use the AI.')
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: controller.signal,
      redirect: 'error',
    })
    if (response.status === 401) throw new AiError('offline', 'Sign in again to use the AI.')
    if (response.status === 429 || response.status === 503) throw new AiError('busy')
    if (response.status === 400 || response.status === 413 || response.status === 422) throw new AiError('bad_answer')
    if (!response.ok) throw new AiError('offline')
    try {
      return await response.json()
    } catch (error) {
      if (controller.signal.aborted) throw error
      throw new AiError('bad_answer')
    }
  } catch (error) {
    controller.signal.throwIfAborted()
    throw error instanceof AiError ? error : new AiError('offline')
  } finally {
    clearTimeout(timeout)
    controller.signal.removeEventListener('abort', rejectOnAbort!)
    signal.removeEventListener('abort', cancel)
  }
}

export async function estimateMeal(input: MealInput, getToken: GetToken, signal: AbortSignal): Promise<FoodItem[]> {
  return validateMeal(await request({ ...input, action: 'meal' }, getToken, signal))
}

export async function draftRoutine(input: RoutineInput, getToken: GetToken, signal: AbortSignal): Promise<Routine> {
  if (input.safetyFlag !== false) throw new AiError('bad_answer', 'Complete the safety check before asking for a workout.')
  return validateRoutine(await request({ ...input, action: 'routine' }, getToken, signal), input.equipment)
}
