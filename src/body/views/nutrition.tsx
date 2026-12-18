import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useToday } from '@/body/components/measure/use-today'
import { ConnectedMealCapture, MealCapture, type MealDraft } from '@/body/components/nutrition/meal-capture'
import { MealEditor } from '@/body/components/nutrition/meal-editor'
import { MealList, MealNameSheet, RemoveMealSheet, SavedMeals } from '@/body/components/nutrition/meal-lists'
import { Supplements } from '@/body/components/nutrition/supplements'
import { actionClass, cardClass, fieldClass } from '@/body/components/nutrition/styles'
import { aiConfigured } from '@/body/lib/ai'
import { mealFoods, mealsOnDay, mealTotals, rankSavedMeals } from '@/body/lib/nutrition'
import { addDays, dayKey } from '@/body/lib/week'
import { newId, useRecords, useStore } from '@/body/store'
import type { Rec } from '@/body/types'
import { Roll } from '@/body/motion'
import { PageTitle, SectionLabel } from '@/body/shell'
import { useCue, type Cue } from '@/body/stage'
import type { DayKey } from '@/lib/dates'
import { cn } from '@/lib/utils'

type Dialog =
  | { kind: 'review'; id: string; draft: MealDraft; date: DayKey; at?: string; updatedAt?: string }
  | { kind: 'save'; id: string; meal: Rec<'meal'> }
  | { kind: 'manage'; meal: Rec<'savedMeal'> }
  | { kind: 'delete'; meal: Rec<'meal'> }
  | { kind: 'remove'; meal: Rec<'savedMeal'> }

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })
const whole = (value: number) => number.format(Math.round(value * 10) / 10)
const CUE: Cue = { focus: 'torso', label: '3D body.' }
const Capture = aiConfigured() ? ConnectedMealCapture : MealCapture

function DailyTotals({ meals, isToday }: { meals: Rec<'meal'>[]; isToday: boolean }) {
  const { calories, protein } = useMemo(() => mealTotals(meals), [meals])
  return (
    <dl aria-label={isToday ? 'Today’s nutrition totals' : 'Nutrition totals for selected day'}
      aria-live="polite" className="grid grid-cols-2 divide-x divide-border border-t border-border">
      {([
        ['Calories', calories, 'kcal'],
        ['Protein', protein, 'g'],
      ] as const).map(([label, total, unit]) => (
        <div key={label} className="min-w-0 p-5">
          <dt className="mb-2 text-[14px] font-semibold text-ink-secondary">{label}</dt>
          <dd>
            {total.incomplete && total.known && <span className="block text-[13px] text-ink-muted">At least</span>}
            {total.incomplete && !total.known ? (
              <span className="text-[18px] leading-tight font-semibold text-ink-secondary">Missing</span>
            ) : (
              <>
                <span className="text-[42px] leading-none font-light tracking-[-0.05em] wrap-anywhere text-ink"><Roll value={total.value} format={whole} /></span>
                <span className="ml-1 text-[13px] text-ink-secondary">{unit}</span>
              </>
            )}
            {total.estimated && <span className="block text-[13px] text-ink-muted">Includes estimates</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function NutritionView({ id: _id }: { id?: string }) {
  useCue(CUE)
  const store = useStore()
  const meals = useRecords('meal')
  const saved = useRecords('savedMeal')
  const [selectedDay, setSelectedDay] = useState<DayKey | null>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [notice, setNotice] = useState('')
  const [captureNotice, setCaptureNotice] = useState('')
  const [captureKey, setCaptureKey] = useState(0)
  const offlineNoticeShown = useRef(false)
  const failedLog = useRef<{ savedId: string; date: DayKey; mealId: string } | null>(null)

  const today = useToday()
  const day = selectedDay && selectedDay < today ? selectedDay : today
  const dayMeals = useMemo(() => mealsOnDay(meals, day), [meals, day])
  const ranked = useMemo(() => rankSavedMeals(saved, meals), [saved, meals])
  const logDay = () => {
    const now = dayKey()
    return selectedDay && selectedDay < now ? selectedDay : now
  }

  function selectDay(next: DayKey) {
    if (!next || next > today) return
    setSelectedDay(next === today ? null : next)
    setNotice('')
  }

  function finish(saved: boolean, message: string) {
    if (!saved) { setNotice(''); return false }
    setDialog(null)
    setNotice(message)
    return true
  }

  return (
    <>
      <PageTitle title="Nutrition" window="window" />
      <section className={cardClass} aria-label="Daily nutrition">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
          <h2 className="text-[16px] font-bold text-ink">{day === today ? 'Today' : 'Past day'}</h2>
          <div className="-mr-2 flex items-center gap-1">
            <button type="button" aria-label="Previous day" className={actionClass} onClick={() => selectDay(addDays(day, -1))}>
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <input
              type="date"
              aria-label="Log date"
              value={day}
              max={today}
              onChange={(event) => selectDay(event.target.value)}
              className={cn(fieldClass, 'w-auto px-1')}
            />
            <button type="button" aria-label="Next day" className={actionClass} onClick={() => selectDay(addDays(day, 1))} disabled={day === today}>
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
        <DailyTotals meals={dayMeals} isToday={day === today} />
      </section>
      <p role="status" className="mt-2 text-[14px] text-ink-muted empty:mt-0">{notice}</p>

      <div>
        <div className="min-w-0">
          <SectionLabel>Add a meal</SectionLabel>
          <Capture
            key={captureKey}
            onReview={(draft, date) => { setNotice(''); setDialog({ kind: 'review', id: newId(), draft, date }) }}
            logDay={logDay}
            onNotice={setCaptureNotice}
            onOffline={() => {
              if (offlineNoticeShown.current) return
              offlineNoticeShown.current = true
              setCaptureNotice('The meal AI isn’t connected yet')
            }}
          />
          <SavedMeals meals={ranked} onManage={(meal) => setDialog({ kind: 'manage', meal })}
            onLog={async (meal) => {
              const items = mealFoods(meal.items)
              if (!items.length) { setNotice('This saved meal has no foods to log.'); return }
              const date = logDay()
              const retry = failedLog.current
              const mealId = retry?.savedId === meal.id && retry.date === date ? retry.mealId : newId()
              const logged = await store.put('meal', mealId, { name: meal.name, items, source: 'saved', date, at: new Date().toISOString() })
              failedLog.current = !logged ? { savedId: meal.id, date, mealId } : null
              setNotice(logged ? `${meal.name} logged.` : '')
            }}
          />
        </div>
        <div className="min-w-0">
          <MealList meals={dayMeals} onAction={(action, meal) => {
            if (action === 'edit') {
              const { id, name, items, source, date, at } = meal
              setDialog({ kind: 'review', id, draft: { name, items, source }, date, at: at || meal.updatedAt, updatedAt: meal.updatedAt })
            } else if (action === 'save') setDialog({ kind: 'save', id: newId(), meal })
            else setDialog({ kind: 'delete', meal })
          }} />
          <Supplements day={day} logDay={logDay} onNotice={setNotice} />
        </div>
      </div>

      {dialog?.kind === 'review' && (
        <MealEditor
          key={dialog.id}
          draft={dialog.draft}
          editing={Boolean(dialog.at)}
          notice={dialog.at ? '' : captureNotice}
          day={dialog.date === today ? undefined : dialog.date}
          onClose={() => { setCaptureNotice(''); setDialog(null) }}
          onSave={async (draft) => {
            if (dialog.updatedAt) {
              const current = store.all('meal').find(({ id }) => id === dialog.id)
              if (current?.updatedAt !== dialog.updatedAt) return 'This meal changed while it was open. Reopen it to make your edits.'
            }
            const stored = await store.put('meal', dialog.id, {
              ...draft, date: dialog.date, at: dialog.at ?? new Date().toISOString(),
            })
            if (!finish(stored, dialog.at ? 'Meal updated.' : 'Meal logged.')) {
              if (dialog.updatedAt) {
                const attempted = store.all('meal').find(({ id }) => id === dialog.id)
                if (attempted) setDialog({ ...dialog, updatedAt: attempted.updatedAt })
              }
              return 'This device couldn’t save the meal. Your edits are still here.'
            }
            if (!dialog.at) setCaptureKey((previous) => previous + 1)
            setSelectedDay(dialog.date === today ? null : dialog.date)
            setCaptureNotice('')
            return ''
          }}
        />
      )}

      {dialog?.kind === 'save' && (
        <MealNameSheet title="Save for later" name={dialog.meal.name} onClose={() => setDialog(null)} onSave={async (name) => {
          const stored = await store.put('savedMeal', dialog.id, { name, items: dialog.meal.items })
          return finish(stored, `${name} saved for later.`)
        }} />
      )}

      {dialog?.kind === 'manage' && (
        <MealNameSheet title="Manage saved meal" name={dialog.meal.name} onClose={() => setDialog(null)}
          onSave={async (name) => {
            const current = store.all('savedMeal').find(({ id }) => id === dialog.meal.id)
            if (!current) return finish(true, 'This saved meal was already removed.')
            const stored = await store.put('savedMeal', current.id, { ...current, name })
            return finish(stored, 'Saved meal renamed.')
          }}
          onRemove={() => setDialog({ kind: 'remove', meal: dialog.meal })}
        />
      )}

      {(dialog?.kind === 'delete' || dialog?.kind === 'remove') && (
        <RemoveMealSheet name={dialog.meal.name} saved={dialog.kind === 'remove'} onClose={() => setDialog(null)}
          onRemove={async () => {
            const removed = await store.remove(dialog.kind === 'remove' ? 'savedMeal' : 'meal', dialog.meal.id)
            return finish(removed, dialog.kind === 'remove' ? 'Saved meal removed.' : 'Meal deleted.')
          }}
        />
      )}
    </>
  )
}
