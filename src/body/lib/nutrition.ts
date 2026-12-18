import type { FoodItem, Meal, Rec, Supplement } from '@/body/types'
import type { DayKey } from '@/lib/dates'
import { FOOD_LIMITS } from '../../../supabase/functions/body-ai/checks'
import { decimal } from '@/body/lib/measure'

type Nutrient = 'calories' | 'protein'
type Total = { value: number; incomplete: boolean; estimated: boolean; known: boolean }

export function mealFoods(items: FoodItem[] | undefined): FoodItem[] {
  return Array.isArray(items) ? items.filter((item) => item && typeof item === 'object') : []
}

export function nutrientValue(value: unknown, field: Nutrient): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= FOOD_LIMITS[field] ? value : null
}

export function mealTotals(meals: readonly Pick<Meal, 'items'>[]): Record<Nutrient, Total> {
  const totals = {
    calories: { value: 0, incomplete: false, estimated: false, known: false },
    protein: { value: 0, incomplete: false, estimated: false, known: false },
  }
  for (const { items } of meals) {
    const foods = mealFoods(items)
    for (const field of ['calories', 'protein'] as const) {
      const total = totals[field]
      if (!foods.length || foods.length !== items?.length) total.incomplete = true
      for (const item of foods) {
        const value = nutrientValue(item[field], field)
        if (value === null) { total.incomplete = true; continue }
        total.value += value
        total.known = true
        total.estimated ||= item.estimated === true
      }
    }
  }
  return totals
}

export function parseNutrient(input: string, field: Nutrient): number | null | undefined {
  return input.trim() ? nutrientValue(decimal(input), field) ?? undefined : null
}

export const emptyFood = (): FoodItem => ({ name: '', portion: '', calories: null, protein: null, estimated: false })

export function editNutrition(item: FoodItem, calories: number | null, protein: number | null): FoodItem {
  const retainedEstimate = (calories !== null && calories === item.calories) || (protein !== null && protein === item.protein)
  return { ...item, calories, protein, estimated: item.estimated === true && retainedEstimate }
}

export function mealsOnDay(meals: readonly Rec<'meal'>[], day: DayKey): Rec<'meal'>[] {
  return meals.filter((meal) => meal.date === day).sort((a, b) => (b.at || b.updatedAt).localeCompare(a.at || a.updatedAt))
}

export function rankSavedMeals(saved: readonly Rec<'savedMeal'>[], meals: readonly Meal[]): Rec<'savedMeal'>[] {
  const signature = (items: FoodItem[]) =>
    JSON.stringify(mealFoods(items).map(({ name, portion, calories, protein, estimated }) => [name, portion, calories, protein, estimated]))
  const byFoods = new Map<string, Rec<'savedMeal'>[]>()
  const byName = new Map<string, Rec<'savedMeal'> | null>()
  for (const meal of saved) {
    const key = signature(meal.items)
    const group = byFoods.get(key)
    if (group) group.push(meal)
    else byFoods.set(key, [meal])
    byName.set(meal.name, byName.has(meal.name) ? null : meal)
  }

  const uses = new Map<string, number>()
  for (const meal of meals) {
    if (meal.source !== 'saved') continue
    const group = byFoods.get(signature(meal.items))
    const match = group?.find((candidate) => candidate.name === meal.name)
      ?? (group?.length === 1 ? group[0] : undefined)
      ?? byName.get(meal.name)
    if (match) uses.set(match.id, (uses.get(match.id) ?? 0) + 1)
  }
  return [...saved].sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || (a.name ?? '').localeCompare(b.name ?? ''))
}

export function recentSupplements(supplements: readonly Rec<'supplement'>[]): Pick<Supplement, 'name' | 'amount'>[] {
  const sorted = supplements.filter(({ name, amount, date }) => typeof name === 'string' && typeof amount === 'string' && typeof date === 'string')
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt))
  const recent = new Map<string, Pick<Supplement, 'name' | 'amount'>>()
  for (const { name, amount } of sorted) {
    const key = JSON.stringify([name.trim().toLowerCase(), amount.trim().toLowerCase()])
    if (!recent.has(key)) recent.set(key, { name, amount })
    if (recent.size === 4) break
  }
  return [...recent.values()]
}
