export const BODY_BYTES = 2_000_000
export const PHOTO_BYTES = 400_000
export const TEXT_LIMIT = 500
export const FOOD_LIMITS = { calories: 10_000, protein: 1_000 } as const
export const FOOD_NAME_LIMIT = 160
export const PORTION_LIMIT = 120
export const ROUTINE_NAME_LIMIT = 100
export const MAX_FOODS = 32
export const MAX_EXERCISES = 8
export const MAX_SHORT_EXERCISES = 2

export const EQUIPMENT = ['machine', 'cable', 'dumbbell', 'barbell', 'bodyweight'] as const
export type Equipment = (typeof EQUIPMENT)[number]

export type AiInput =
  | { action: 'meal'; text: string; photo: string | null }
  | { action: 'routine'; goal: string; note: string; weeklyVisits: number; equipment: Equipment[]; age: number; safetyFlag: false }

export function asObject(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected an object')
  return value as Record<string, unknown>
}

function fields(value: Record<string, unknown>, allowed: readonly string[]) {
  if (Object.keys(value).some((key) => !allowed.includes(key))) throw new Error('Unexpected field')
}

function text(value: unknown, max: number, allowEmpty = false): string {
  if (typeof value !== 'string' || value.length > max || (!allowEmpty && !value.trim())) throw new Error('Invalid text')
  return value.trim()
}

function integer(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error('Invalid integer')
  }
  return value
}

function nutrient(value: unknown, max: number): number | null {
  if (value == null) return null
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) throw new Error('Invalid nutrient')
  return value
}

function list(value: unknown, max: number): unknown[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > max) throw new Error('Invalid list')
  return [...value]
}

function jpeg(value: unknown): string | null {
  if (value == null) return null
  const prefix = 'data:image/jpeg;base64,'
  if (typeof value !== 'string' || !value.startsWith(prefix)) throw new Error('Expected a JPEG photo')
  const encoded = value.slice(prefix.length)
  if (encoded.length > Math.ceil(PHOTO_BYTES / 3) * 4 || encoded.length % 4 !== 0
    || !encoded.startsWith('/9j/') || !/^[a-zA-Z0-9+/]+={0,2}$/.test(encoded)) {
    throw new Error('Invalid JPEG encoding')
  }
  const padding = encoded.endsWith('==') ? 2 : Number(encoded.endsWith('='))
  if (encoded.length * 3 / 4 - padding >= PHOTO_BYTES) throw new Error('Photo is too large')
  return value
}

export function checkInput(value: unknown): AiInput {
  const input = asObject(value)
  if (input.action === 'meal') {
    fields(input, ['action', 'text', 'photo'])
    const description = text(input.text ?? '', TEXT_LIMIT, true)
    const photo = jpeg(input.photo)
    if (!description && !photo) throw new Error('A meal needs text or a photo')
    return { action: 'meal', text: description, photo }
  }
  if (input.action === 'routine') {
    fields(input, ['action', 'goal', 'note', 'weeklyVisits', 'equipment', 'age', 'safetyFlag'])
    const goal = text(input.goal, TEXT_LIMIT)
    const note = text(input.note ?? '', TEXT_LIMIT, true)
    if (input.safetyFlag !== false) throw new Error('Routine request unavailable')
    const equipment = input.equipment
    if (!Array.isArray(equipment) || equipment.length > EQUIPMENT.length
      || [...equipment].some((item) => !EQUIPMENT.includes(item))) throw new Error('Unknown equipment')
    return {
      action: 'routine', goal, note, equipment,
      weeklyVisits: integer(input.weeklyVisits, 1, 7),
      age: integer(input.age, 1, 120), safetyFlag: false,
    }
  }
  throw new Error('Unknown action')
}

export function checkMeal(value: unknown) {
  const meal = asObject(value)
  fields(meal, ['items'])
  return {
    items: list(meal.items, MAX_FOODS).map((value) => {
      const item = asObject(value)
      fields(item, ['name', 'portion', 'calories', 'protein'])
      return {
        name: text(item.name, FOOD_NAME_LIMIT),
        portion: text(item.portion, PORTION_LIMIT, true),
        calories: nutrient(item.calories, FOOD_LIMITS.calories),
        protein: nutrient(item.protein, FOOD_LIMITS.protein),
      }
    }),
  }
}

export function checkRoutine(value: unknown, exerciseIds: ReadonlySet<string>) {
  const plan = asObject(value)
  fields(plan, ['name', 'warmupMinutes', 'items', 'short'])

  function exercises(value: unknown, max: number) {
    const seen = new Set<string>()
    return list(value, max).map((value) => {
      const item = asObject(value)
      fields(item, ['exerciseId', 'sets', 'reps'])
      const id = item.exerciseId
      if (typeof id !== 'string' || !exerciseIds.has(id) || seen.has(id)) throw new Error('Invalid exercise choice')
      seen.add(id)
      return { exerciseId: id, sets: integer(item.sets, 1, 4), reps: integer(item.reps, 5, 15) }
    })
  }

  const items = exercises(plan.items, MAX_EXERCISES)
  const short = asObject(plan.short)
  fields(short, ['warmupMinutes', 'items'])
  const shortItems = exercises(short.items, MAX_SHORT_EXERCISES)
  for (const item of shortItems) {
    const full = items.find((full) => full.exerciseId === item.exerciseId)
    if (!full || item.sets > full.sets || item.reps > full.reps) throw new Error('Invalid short exercise')
  }
  const warmupMinutes = integer(plan.warmupMinutes, 0, 30)
  return {
    name: text(plan.name, ROUTINE_NAME_LIMIT),
    warmupMinutes,
    items,
    short: { warmupMinutes: integer(short.warmupMinutes, 0, warmupMinutes), items: shortItems },
  }
}
