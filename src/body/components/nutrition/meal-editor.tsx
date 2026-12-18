import { Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Sheet } from '@/body/components/exercise-media'
import { editNutrition, emptyFood, mealFoods, nutrientValue, parseNutrient } from '@/body/lib/nutrition'
import { newId } from '@/body/store'
import type { FoodItem } from '@/body/types'
import { prettyDay, type DayKey } from '@/lib/dates'
import { FOOD_LIMITS } from '../../../../supabase/functions/body-ai/checks'
import type { MealDraft } from './meal-capture'
import { actionClass, fieldClass, primaryClass } from './styles'

type Row = { id: string; item: FoodItem; calories: string; protein: string }
type Props = {
  draft: MealDraft
  editing: boolean
  notice: string
  day?: DayKey
  onClose: () => void
  onSave: (draft: MealDraft) => Promise<string>
}

const makeRow = (food = emptyFood()): Row => {
  const item = { ...food, name: food.name ?? '', portion: food.portion ?? '',
    calories: nutrientValue(food.calories, 'calories'), protein: nutrientValue(food.protein, 'protein') }
  return { id: newId(), item, calories: String(item.calories ?? ''), protein: String(item.protein ?? '') }
}

function rowNutrient(row: Row, field: 'calories' | 'protein') {
  return row[field] === String(row.item[field] ?? '') ? row.item[field] : parseNutrient(row[field], field)
}

export function MealEditor({ draft, editing, notice, day, onClose, onSave }: Props) {
  const [name, setName] = useState(draft.name)
  const [rows, setRows] = useState(() => {
    const items = mealFoods(draft.items)
    return items.length ? items.map(makeRow) : [makeRow()]
  })
  const [error, setError] = useState('')
  const update = (id: string, change: (row: Row) => Row) =>
    setRows((previous) => previous.map((row) => row.id === id ? change(row) : row))

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const items: FoodItem[] = []
    for (const row of rows) {
      const food = row.item.name.trim()
      if (!food) {
        setError('Give each food a name, or remove the empty row.')
        return
      }
      const calories = rowNutrient(row, 'calories')
      const protein = rowNutrient(row, 'protein')
      if (calories === undefined || protein === undefined) {
        setError(`Enter calories from 0 to ${FOOD_LIMITS.calories.toLocaleString()} and protein from 0 to ${FOOD_LIMITS.protein.toLocaleString()} g, or leave the field blank.`)
        return
      }
      items.push(editNutrition({ ...row.item, name: food, portion: row.item.portion.trim() }, calories, protein))
    }
    setError(await onSave({ ...draft, name: name.trim() || items[0]?.name || 'Meal', items }))
  }

  return (
    <Sheet title={editing ? 'Edit meal' : 'Review meal'} onClose={onClose}>
      {day && <p className="mb-3 text-[14px] text-ink-muted">Log date · {prettyDay(day)}</p>}
      {notice && <p role="status" className="mb-3 text-[14px] text-ink-muted">{notice}</p>}
      <form onSubmit={save} className="space-y-3">
        <label className="block text-[14px] font-semibold text-ink">
          Meal name
          <input value={name} onChange={(event) => setName(event.target.value)} className={`${fieldClass} mt-1`} />
        </label>

        {rows.map((row, index) => {
          const nextCalories = rowNutrient(row, 'calories')
          const nextProtein = rowNutrient(row, 'protein')
          const isEstimate = nextCalories !== undefined && nextProtein !== undefined
            && (nextCalories !== null || nextProtein !== null)
            && editNutrition(row.item, nextCalories, nextProtein).estimated
          return (
            <fieldset key={row.id} className="rounded-xl border border-border px-3 pb-3">
              <legend className="px-1 text-[14px] font-semibold text-ink">Food {index + 1}</legend>
              <div className="flex min-h-11 items-center justify-between gap-2">
                <span className="text-[13px] text-ink-muted">
                  {isEstimate ? 'Estimate' : ''}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${row.item.name || `food ${index + 1}`}`}
                  className={`${actionClass} -mr-2 text-critical`}
                  onClick={() => setRows((previous) => previous.filter(({ id }) => id !== row.id))}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['name', 'portion', 'calories', 'protein'] as const).map((field) => {
                  const numeric = field === 'calories' || field === 'protein'
                  const label = { name: 'Food name', portion: 'Portion', calories: 'Calories', protein: 'Protein (g)' }[field]
                  return (
                    <label key={field} className="min-w-0 text-[13px] font-semibold text-ink-secondary">
                      {label}
                      <input
                        value={numeric ? row[field] : row.item[field]}
                        inputMode={numeric ? 'decimal' : undefined}
                        placeholder={numeric ? 'Missing' : undefined}
                        onChange={(event) => {
                          const value = event.target.value
                          update(row.id, (previous) => numeric
                            ? { ...previous, [field]: value }
                            : { ...previous, item: { ...previous.item, [field]: value } })
                        }}
                        className={`${fieldClass} mt-1`}
                      />
                    </label>
                  )
                })}
              </div>
            </fieldset>
          )
        })}

        <button type="button" className={actionClass} onClick={() => setRows((previous) => [...previous, makeRow()])}>
          <Plus size={18} aria-hidden="true" /> Add food
        </button>
        {error && <p role="alert" className="text-[14px] text-critical">{error}</p>}
        <button type="submit" disabled={rows.length === 0} className={`${primaryClass} w-full`}>Save meal</button>
      </form>
    </Sheet>
  )
}
