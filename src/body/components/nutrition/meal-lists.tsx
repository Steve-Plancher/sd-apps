import { Bookmark, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Sheet } from '@/body/components/exercise-media'
import { mealFoods, nutrientValue } from '@/body/lib/nutrition'
import type { FoodItem, Rec } from '@/body/types'
import { SectionLabel } from '@/components/layout/app-shell'
import { actionClass, cardClass, fieldClass, primaryClass } from './styles'

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })

function FoodSummary({ item }: { item: FoodItem }) {
  const kcal = nutrientValue(item.calories, 'calories')
  const grams = nutrientValue(item.protein, 'protein')
  const calories = kcal === null ? 'Calories missing' : `${number.format(kcal)} kcal`
  const protein = grams === null ? 'Protein missing' : `${number.format(grams)} g protein`
  const estimated = item.estimated && (kcal !== null || grams !== null)
  return (
    <li className="text-[14px] wrap-anywhere text-ink-secondary">
      <span className="font-semibold text-ink">{item.name}</span>
      {item.portion && <span> · {item.portion}</span>}
      <span className="block text-[13px] text-ink-muted">{calories} · {protein}{estimated ? ' · Estimate' : ''}</span>
    </li>
  )
}

type MealAction = 'edit' | 'save' | 'delete'

export function MealList({ meals, onAction }: {
  meals: Rec<'meal'>[]
  onAction: (action: MealAction, meal: Rec<'meal'>) => void
}) {
  return (
    <>
      <SectionLabel>Meal log</SectionLabel>
      <div className={cardClass}>
        {meals.length === 0 ? (
          <p className="px-4 py-4 text-[15px] text-ink-muted">No meals logged for this day.</p>
        ) : (
          <ul className="divide-y divide-border">
            {meals.map((meal) => (
              <li key={meal.id} className="px-4 pt-3 pb-2">
                <h3 className="text-base font-bold wrap-anywhere text-ink">{meal.name}</h3>
                <ul className="mt-2 space-y-1.5">
                  {mealFoods(meal.items).map((item, index) => <FoodSummary key={index} item={item} />)}
                </ul>
                <div className="mt-1 -ml-2 flex flex-wrap gap-x-1">
                  <button type="button" className={actionClass} onClick={() => onAction('edit', meal)} aria-label={`Edit ${meal.name}`}>
                    <Pencil size={16} aria-hidden="true" /> Edit
                  </button>
                  <button type="button" className={actionClass} onClick={() => onAction('save', meal)} aria-label={`Save ${meal.name} for later`}>
                    <Bookmark size={16} aria-hidden="true" /> Save for later
                  </button>
                  <button type="button" className={`${actionClass} text-critical`} onClick={() => onAction('delete', meal)} aria-label={`Delete ${meal.name}`}>
                    <Trash2 size={16} aria-hidden="true" /> Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

export function SavedMeals({ meals, onLog, onManage }: {
  meals: Rec<'savedMeal'>[]
  onLog: (meal: Rec<'savedMeal'>) => void
  onManage: (meal: Rec<'savedMeal'>) => void
}) {
  if (meals.length === 0) return null
  return (
    <>
      <SectionLabel>Saved meals</SectionLabel>
      <ul className={`${cardClass} divide-y divide-border`}>
        {meals.map((meal) => (
          <li key={meal.id} className="flex items-center gap-1 px-3 py-1.5">
            <button type="button" className={`${actionClass} min-w-0 flex-1 justify-start text-left`} onClick={() => onLog(meal)} aria-label={`Log ${meal.name}`}>
              <Plus size={17} className="shrink-0" aria-hidden="true" />
              <span className="wrap-anywhere">{meal.name}</span>
            </button>
            <button type="button" className={actionClass} onClick={() => onManage(meal)} aria-label={`Manage ${meal.name}`}>
              <ChevronRight size={19} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

export function MealNameSheet({ title, name, onClose, onSave, onRemove }: {
  title: string
  name: string
  onClose: () => void
  onSave: (name: string) => Promise<boolean>
  onRemove?: () => void
}) {
  const [value, setValue] = useState(name)
  const [error, setError] = useState('')

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!value.trim()) return setError('Enter a name for this saved meal.')
    if (!await onSave(value.trim())) setError('This device couldn’t save the change.')
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <label className="block text-[14px] font-semibold text-ink">
          Saved meal name
          <input value={value} onChange={(event) => setValue(event.target.value)} className={`${fieldClass} mt-1`} />
        </label>
        {error && <p role="alert" className="text-[14px] text-critical">{error}</p>}
        <div className="flex flex-wrap justify-between gap-2">
          <button type="submit" className={primaryClass}>{onRemove ? 'Save name' : 'Save for later'}</button>
          {onRemove && (
            <button type="button" className={`${actionClass} text-critical`} onClick={onRemove}>Remove saved meal</button>
          )}
        </div>
      </form>
    </Sheet>
  )
}

export function RemoveMealSheet({ name, saved, onClose, onRemove }: {
  name: string
  saved: boolean
  onClose: () => void
  onRemove: () => Promise<boolean>
}) {
  const [error, setError] = useState('')
  return (
    <Sheet title={saved ? 'Remove saved meal?' : 'Delete logged meal?'} onClose={onClose}>
      <p className="mb-3 text-[15px] wrap-anywhere text-ink-secondary">{name}</p>
      {error && <p role="alert" className="mb-2 text-[14px] text-critical">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className={actionClass} onClick={onClose}>Cancel</button>
        <button
          type="button"
          className={`${primaryClass} bg-critical hover:bg-critical`}
          onClick={async () => { if (!await onRemove()) setError('This device couldn’t remove the meal.') }}
        >
          {saved ? 'Remove saved meal' : 'Delete meal'}
        </button>
      </div>
    </Sheet>
  )
}
