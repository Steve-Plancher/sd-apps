import type { FoodItem, Meal, Rec, Supplement } from '@/body/types'
import type { DayKey } from '@/lib/dates'
import { FOOD_LIMITS } from '../../../supabase/functions/body-ai/checks'

type Nutrient = 'calories' | 'protein'
type Total = { value: number; incomplete: boolean; estimated: boolean }

export function mealTotals(meals: readonly Pick<Meal, 'items'>[]): Record<Nutrient, Total> {
  const totals = {
    calories: { value: 0, incomplete: false, estimated: false },
    protein: { value: 0, incomplete: false, estimated: false },
  }
  for (const { items } of meals) {
    for (const item of items) {
      for (const field of ['calories', 'protein'] as const) {
        const value = item[field]
        const total = totals[field]
        if (value == null) {
          total.incomplete = true
        } else {
          total.value += value
          total.estimated ||= item.estimated
        }
      }
    }
  }
  return totals
}

export function parseNutrient(input: string, field: Nutrient): number | null | undefined {
  const text = input.trim()
  if (!text) return null
  if (!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text)) return undefined
  const value = Number(text.replace(',', '.'))
  return value <= FOOD_LIMITS[field] ? value : undefined
}

export const emptyFood = (): FoodItem => ({ name: '', portion: '', calories: null, protein: null, estimated: false })

export function editNutrition(item: FoodItem, calories: number | null, protein: number | null): FoodItem {
  return { ...item, calories, protein, estimated: item.estimated && calories === item.calories && protein === item.protein }
}

export function mealsOnDay(meals: readonly Rec<'meal'>[], day: DayKey): Rec<'meal'>[] {
  return meals.filter((meal) => meal.date === day).sort((a, b) => b.at.localeCompare(a.at))
}

export function rankSavedMeals(saved: readonly Rec<'savedMeal'>[], meals: readonly Meal[]): Rec<'savedMeal'>[] {
  const signature = (items: FoodItem[]) =>
    JSON.stringify(items.map(({ name, portion, calories, protein, estimated }) => [name, portion, calories, protein, estimated]))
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
  return [...saved].sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || a.name.localeCompare(b.name))
}

export function recentSupplements(supplements: readonly Rec<'supplement'>[]): Pick<Supplement, 'name' | 'amount'>[] {
  const sorted = [...supplements].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt))
  const recent = new Map<string, Pick<Supplement, 'name' | 'amount'>>()
  for (const { name, amount } of sorted) {
    const key = JSON.stringify([name.trim().toLowerCase(), amount.trim().toLowerCase()])
    if (!recent.has(key)) recent.set(key, { name, amount })
    if (recent.size === 4) break
  }
  return [...recent.values()]
}
