import { editNutrition, mealTotals, mealsOnDay, parseNutrient, rankSavedMeals, recentSupplements } from '@/body/lib/nutrition'
import type { FoodItem, Rec } from '@/body/types'
import { check } from './check'

const item: FoodItem = { name: 'Beans', portion: '1 bowl', calories: 320, protein: 18.5, estimated: true }
const missing: FoodItem = { name: 'Toast', portion: '1 slice', calories: null, protein: 0, estimated: false }

check('calories and protein keep separate completeness and estimate flags', mealTotals([{ items: [item, missing] }]), {
  calories: { value: 320, incomplete: true, estimated: true, known: true },
  protein: { value: 18.5, incomplete: false, estimated: true, known: true },
})
check('an unknown nutrient stays incomplete even if no amount is known', mealTotals([{ items: [missing] }]).calories,
  { value: 0, incomplete: true, estimated: false, known: false })
check('an empty day has complete zero totals', mealTotals([]).calories, { value: 0, incomplete: false, estimated: false, known: false })
check('an unknown estimate does not mark a known manual sum estimated',
  mealTotals([{ items: [{ ...item, protein: null }, { ...missing, protein: 3 }] }]).protein,
  { value: 3, incomplete: true, estimated: false, known: true })
check('decimal comma and point are accepted', ['12,5', '.5', '0'].map((input) => parseNutrient(input, 'protein')), [12.5, 0.5, 0])
check('blank differs from invalid input', [parseNutrient(' ', 'protein') === null, parseNutrient('-', 'protein') === undefined], [true, true])
check('negative, infinite, mixed separators and absurd amounts are rejected',
  ['-5', 'Infinity', '1.500,5', '10001', '1e2'].every((input) => parseNutrient(input, 'calories') === undefined))
check('editing one AI number keeps the estimate label for the other', [
  editNutrition(item, 320, null).estimated,
  editNutrition(item, 300, 18.5).estimated,
  editNutrition(item, 320, 18.5).estimated,
  editNutrition(item, 300, 20).estimated,
], [true, true, true, false])
check('invalid legacy nutrient amounts are missing, while a recorded zero remains known',
  mealTotals([{ items: [{ ...item, protein: NaN }, missing] }]).protein,
  { value: 0, incomplete: true, estimated: false, known: true })
check('a partial meal with no food list makes totals incomplete', (() => {
  try { return mealTotals([{} as Pick<Rec<'meal'>, 'items'>]).calories.incomplete } catch { return false }
})())

const past = '2026-12-17'
const today = '2026-12-18'
const at = '2026-12-18T05:10:00.000Z'
const meal: Rec<'meal'> = { id: '1', name: 'Beans', date: past, at, updatedAt: at, items: [item], source: 'saved' }
const newer: Rec<'meal'> = { ...meal, id: '2', at: '2026-12-18T05:15:00.000Z' }
check('history uses the recorded local day and shows recent logs first',
  mealsOnDay([meal, { ...meal, id: '3', date: today }, newer], past).map(({ id }) => id), ['2', '1'])
check('old meal records without a creation time fall back to their update time', (() => {
  try { return mealsOnDay([meal, { ...newer, at: undefined!, updatedAt: newer.at }], past).map(({ id }) => id) } catch { return null }
})(), ['2', '1'])

const saved: Rec<'savedMeal'>[] = [
  { id: 'a', name: 'A toast', items: [missing], updatedAt: at },
  { id: 'b', name: 'Renamed beans', items: [item], updatedAt: at },
]
check('most-used meals sort first and a unique renamed recipe keeps its count',
  rankSavedMeals(saved, [meal, { ...meal, name: 'A toast', items: [missing], source: 'manual' }]).map(({ id }) => id), ['b', 'a'])
check('same-food recipes with distinct names count against the matching name',
  rankSavedMeals([...saved, { ...saved[1], id: 'c', name: 'Beans' }], [meal]).map(({ id }) => id), ['c', 'a', 'b'])

check('a saved meal still counts when its logged quantities were corrected',
  rankSavedMeals(saved, [{ ...meal, name: 'Renamed beans', items: [{ ...item, calories: 340 }] }]).map(({ id }) => id), ['b', 'a'])

const supplement: Rec<'supplement'> = { id: '1', name: 'Vitamin', amount: '1 tablet', date: past, updatedAt: at }
check('recent supplements are deduplicated by name and amount with recent wording kept',
  recentSupplements([
    supplement, { ...supplement, id: '2', name: 'vitamin', date: today },
    { ...supplement, id: '3', name: 'Vitamin', amount: '2 tablets' },
  ]), [{ name: 'vitamin', amount: '1 tablet' }, { name: 'Vitamin', amount: '2 tablets' }])
