import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ConnectedMealCapture, MealCapture, type MealDraft } from '@/body/components/nutrition/meal-capture'
import { MealEditor } from '@/body/components/nutrition/meal-editor'
import { MealList, MealNameSheet, RemoveMealSheet, SavedMeals } from '@/body/components/nutrition/meal-lists'
import { Supplements } from '@/body/components/nutrition/supplements'
import { actionClass, cardClass, fieldClass } from '@/body/components/nutrition/styles'
import { aiConfigured } from '@/body/lib/ai'
import { mealsOnDay, mealTotals, rankSavedMeals } from '@/body/lib/nutrition'
import { addDays, dayKey } from '@/body/lib/week'
import { newId, useRecords, useStore } from '@/body/store'
import type { Rec } from '@/body/types'
import { PageTitle, SectionLabel } from '@/components/layout/app-shell'
import type { DayKey } from '@/lib/dates'
import { cn } from '@/lib/utils'

type Dialog =
  | { kind: 'review'; id: string; draft: MealDraft; date: DayKey; at?: string }
  | { kind: 'save'; id: string; meal: Rec<'meal'> }
  | { kind: 'manage'; meal: Rec<'savedMeal'> }
  | { kind: 'delete'; meal: Rec<'meal'> }
  | { kind: 'remove'; meal: Rec<'savedMeal'> }

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })
const Capture = aiConfigured() ? ConnectedMealCapture : MealCapture

function useToday() {
  const [today, setToday] = useState(dayKey)
  useEffect(() => {
    let timer: number
    function schedule(now: Date) {
      const tomorrow = new Date(now)
      tomorrow.setHours(24, 0, 0, 0)
      window.clearTimeout(timer)
      timer = window.setTimeout(refresh, tomorrow.getTime() - now.getTime())
    }
    function refresh() {
      const now = new Date()
      setToday(dayKey(now))
      schedule(now)
    }
    schedule(new Date())
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return today
}

function DailyTotals({ meals, isToday }: { meals: Rec<'meal'>[]; isToday: boolean }) {
  const { calories, protein } = useMemo(() => mealTotals(meals), [meals])
  return (
    <dl aria-label={isToday ? 'Today’s nutrition totals' : 'Nutrition totals for selected day'}
      aria-live="polite" className="grid grid-cols-2 divide-x divide-border border-t border-border">
      {([
        ['Calories', calories, 'kcal'],
        ['Protein', protein, 'g'],
      ] as const).map(([label, total, unit]) => (
        <div key={label} className="min-w-0 p-4">
          <dt className="text-[14px] font-semibold text-ink-secondary">{label}</dt>
          <dd>
            {total.incomplete && total.value > 0 && <span className="block text-[13px] text-ink-muted">At least</span>}
            {total.incomplete && total.value === 0 ? (
              <span className="text-[18px] leading-tight font-semibold text-ink-secondary">Missing</span>
            ) : (
              <>
                <span className="text-[26px] leading-tight font-bold wrap-anywhere text-ink tabular-nums">{number.format(total.value)}</span>
                <span className="ml-1 text-[14px] text-ink-secondary">{unit}</span>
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
  const store = useStore()
  const meals = useRecords('meal')
  const saved = useRecords('savedMeal')
  const [selectedDay, setSelectedDay] = useState<DayKey | null>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [notice, setNotice] = useState('')
  const [captureNotice, setCaptureNotice] = useState('')
  const [captureKey, setCaptureKey] = useState(0)
  const offlineNoticeShown = useRef(false)

  const today = useToday()
  const day = selectedDay && selectedDay < today ? selectedDay : today
  const dayMeals = useMemo(() => mealsOnDay(meals, day), [meals, day])
  const ranked = useMemo(() => rankSavedMeals(saved, meals), [saved, meals])

  function selectDay(next: DayKey) {
    if (!next || next > today) return
    setSelectedDay(next === today ? null : next)
    setNotice('')
  }

  function finish(message: string) {
    if (store.error) return false
    setDialog(null)
    setNotice(message)
    return true
  }

  return (
    <>
      <PageTitle title="Nutrition" />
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

      <div className="sm:grid sm:grid-cols-2 sm:gap-x-4">
        <div className="min-w-0">
          <SectionLabel>Add a meal</SectionLabel>
          <Capture
            key={captureKey}
            onReview={(draft) => { setNotice(''); setDialog({ kind: 'review', id: newId(), draft, date: day }) }}
            onNotice={setCaptureNotice}
            onOffline={() => {
              if (offlineNoticeShown.current) return
              offlineNoticeShown.current = true
              setCaptureNotice('The meal AI isn’t connected yet')
            }}
          />
          <SavedMeals meals={ranked} onManage={(meal) => setDialog({ kind: 'manage', meal })}
            onLog={(meal) => {
              store.put('meal', newId(), { name: meal.name, items: meal.items, source: 'saved', date: day, at: new Date().toISOString() })
              if (!store.error) setNotice(`${meal.name} logged.`)
            }}
          />
        </div>
        <div className="min-w-0">
          <MealList meals={dayMeals} onAction={(action, meal) => {
            if (action === 'edit') {
              const { id, name, items, source, date, at } = meal
              setDialog({ kind: 'review', id, draft: { name, items, source }, date, at })
            } else if (action === 'save') setDialog({ kind: 'save', id: newId(), meal })
            else setDialog({ kind: 'delete', meal })
          }} />
          <Supplements day={day} onNotice={setNotice} />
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
          onSave={(draft) => {
            store.put('meal', dialog.id, {
              ...draft, date: dialog.date, at: dialog.at ?? new Date().toISOString(),
            })
            if (!finish(dialog.at ? 'Meal updated.' : 'Meal logged.')) return false
            if (!dialog.at) setCaptureKey((previous) => previous + 1)
            setSelectedDay(dialog.date === today ? null : dialog.date)
            setCaptureNotice('')
            return true
          }}
        />
      )}

      {dialog?.kind === 'save' && (
        <MealNameSheet title="Save for later" name={dialog.meal.name} onClose={() => setDialog(null)} onSave={(name) => {
          store.put('savedMeal', dialog.id, { name, items: dialog.meal.items })
          return finish(`${name} saved for later.`)
        }} />
      )}

      {dialog?.kind === 'manage' && (
        <MealNameSheet title="Manage saved meal" name={dialog.meal.name} onClose={() => setDialog(null)}
          onSave={(name) => {
            store.put('savedMeal', dialog.meal.id, { name, items: dialog.meal.items })
            return finish('Saved meal renamed.')
          }}
          onRemove={() => setDialog({ kind: 'remove', meal: dialog.meal })}
        />
      )}

      {(dialog?.kind === 'delete' || dialog?.kind === 'remove') && (
        <RemoveMealSheet name={dialog.meal.name} saved={dialog.kind === 'remove'} onClose={() => setDialog(null)}
          onRemove={() => {
            store.remove(dialog.kind === 'remove' ? 'savedMeal' : 'meal', dialog.meal.id)
            return finish(dialog.kind === 'remove' ? 'Saved meal removed.' : 'Meal deleted.')
          }}
        />
      )}
    </>
  )
}
