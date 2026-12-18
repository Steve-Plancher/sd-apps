import { ArrowDown, ArrowUp, ChevronLeft, Plus, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { Sheet } from '@/body/components/exercise-media'
import { EXERCISES } from '@/body/data/exercises'
import { STARTER } from '@/body/data/starter'
import { exerciseName } from '@/body/lib/training'
import { bodyHref } from '@/body/router'
import { useStore } from '@/body/store'
import { MUSCLES, type Routine, type RoutineItem } from '@/body/types'
import { PageTitle } from '@/components/layout/app-shell'
import { card, focus, input, primary, quiet } from './styles'

function PlanNumber({ label, value, min, onChange }: { label: string; value: number; min: number; onChange: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[14px] font-semibold text-ink">{label}</label>
      <input id={id} value={draft ?? String(value)} inputMode="numeric" className={input} onBlur={() => setDraft(null)}
        onChange={(event) => {
          const text = event.target.value
          if (!/^\d*$/.test(text)) return
          setDraft(text)
          const n = Number(text)
          if (text && Number.isSafeInteger(n) && n >= min) onChange(n)
        }} />
    </div>
  )
}

function ExerciseSearch({ items, onClose, onChoose }: { items: RoutineItem[]; onClose: () => void; onChoose: (exerciseId: string) => void }) {
  const [query, setQuery] = useState('')
  const search = useId()
  const term = query.trim().toLowerCase()
  const results = EXERCISES.filter(({ id, name, main, equipment }) => !items.some((item) => item.exerciseId === id)
    && `${name} ${equipment} ${main.map((muscle) => MUSCLES[muscle]).join(' ')}`.toLowerCase().includes(term))
  return (
    <Sheet title="Add exercise" onClose={onClose}>
      <label htmlFor={search} className="mb-1 block text-[15px] font-semibold text-ink">Search exercises</label>
      <input id={search} type="search" className={input} value={query} onChange={(event) => setQuery(event.target.value)} />
      <p role="status" className={results.length ? 'sr-only' : 'mt-3 text-[15px] text-ink-secondary'}>
        {results.length ? `${results.length} exercises found` : 'No exercises found.'}
      </p>
      <ul className="mt-2 divide-y divide-border">
        {results.map((exercise) => (
          <li key={exercise.id}>
            <button type="button" className={`${focus} flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-[15px] font-semibold text-ink hover:bg-surface-2`}
              aria-label={`Add ${exercise.name}`} aria-describedby={`${search}-${exercise.id}`}
              onClick={() => onChoose(exercise.id)}>
              <span>
                {exercise.name}
                <span id={`${search}-${exercise.id}`} className="block text-[13px] font-normal text-ink-muted">
                  {exercise.main.map((muscle) => MUSCLES[muscle]).join(' · ')}
                </span>
              </span>
              <Plus size={18} className="shrink-0 text-accent" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}

export function RoutineEditor({ routine }: { routine: Routine & { id: string } }) {
  const store = useStore()
  const [version, setVersion] = useState<'full' | 'short'>('full')
  const [nameDraft, setNameDraft] = useState<string | null>(null)
  const [dialog, setDialog] = useState<'add' | 'restore' | null>(null)
  const [status, setStatus] = useState('')
  const nameId = useId()
  const plan = version === 'full' ? routine : routine.short

  async function save(change: (current: Routine) => Routine | null, message?: string) {
    const saved = await store.update('routine', routine.id, (current) => change(current ?? routine))
    if (saved && message) setStatus(message)
    else if (!saved && !store.error) setStatus('This plan changed in another tab. Try the edit again.')
    return saved
  }

  function changePlan(update: Partial<Routine['short']>, message?: string) {
    return save((current) => {
      const activePlan = version === 'full' ? current : current.short
      if (update.items && JSON.stringify(activePlan.items) !== JSON.stringify(plan.items)) return null
      return version === 'full' ? { ...current, ...update, source: 'custom' }
        : { ...current, short: { ...current.short, ...update }, source: 'custom' }
    }, message)
  }

  function move(index: number, by: number) {
    const to = index + by
    const items = [...plan.items]
    const item = items[index]
    items[index] = items[to]
    items[to] = item
    void changePlan({ items }, `${exerciseName(item.exerciseId)} moved to position ${to + 1}.`)
  }

  function updateItem(index: number, field: 'sets' | 'reps', value: number) {
    if (value === plan.items[index][field]) return
    void changePlan({ items: plan.items.map((item, i) => i === index ? { ...item, [field]: value } : item) })
  }

  return (
    <>
      <a href={bodyHref.training} className={`${quiet} -ml-2 mb-2`}><ChevronLeft size={18} aria-hidden="true" />Training</a>
      <PageTitle title="Edit routine" subtitle="Changes save as you edit." />
      <div className="space-y-3">
        <section className={`${card} space-y-4 p-4 sm:p-5`}>
          <div>
            <label htmlFor={nameId} className="mb-1 block text-[15px] font-semibold text-ink">Routine name</label>
            <input id={nameId} className={input} value={nameDraft ?? routine.name} onBlur={() => setNameDraft(null)}
              onChange={(event) => {
                const text = event.target.value
                setNameDraft(text)
                const name = text.trim()
                if (name && name !== routine.name) void save((current) => ({ ...current, name, source: 'custom' }))
              }} />
          </div>
          <div role="group" aria-label="Plan version" className="grid grid-cols-2 gap-2">
            {(['full', 'short'] as const).map((kind) => (
              <button type="button" key={kind} aria-pressed={version === kind} onClick={() => setVersion(kind)}
                className={`${quiet} border ${version === kind ? 'border-accent bg-surface-2' : 'border-border'}`}>
                {kind === 'full' ? 'Full version' : 'Short version'}
              </button>
            ))}
          </div>
          <div className="max-w-52">
            <PlanNumber key={version} label="Warm-up minutes" value={plan.warmupMinutes} min={0}
              onChange={(warmupMinutes) => {
                if (warmupMinutes !== plan.warmupMinutes) void changePlan({ warmupMinutes })
              }} />
          </div>
        </section>
        <section className={card} aria-label={`${version === 'full' ? 'Full' : 'Short'} version exercises`}>
          <ol className="divide-y divide-border">
            {plan.items.map((item, index) => {
              const name = exerciseName(item.exerciseId)
              return (
                <li key={`${version}:${item.exerciseId}:${plan.items.slice(0, index).filter((row) => row.exerciseId === item.exerciseId).length}`}
                  className="px-4 py-3 sm:px-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="min-w-0 break-words text-[16px] font-bold text-ink">{name}</h2>
                    <div className="-mr-1 flex shrink-0">
                      <button type="button" className={`${quiet} w-11 px-0`} disabled={index === 0}
                        aria-label={`Move ${name} up`} onClick={() => move(index, -1)}><ArrowUp size={18} aria-hidden="true" /></button>
                      <button type="button" className={`${quiet} w-11 px-0`} disabled={index === plan.items.length - 1}
                        aria-label={`Move ${name} down`} onClick={() => move(index, 1)}><ArrowDown size={18} aria-hidden="true" /></button>
                      <button type="button" className={`${quiet} w-11 px-0 text-ink-secondary`} disabled={plan.items.length === 1}
                        aria-label={`Remove ${name}`} onClick={() => void changePlan({ items: plan.items.filter((_, i) => i !== index) }, `${name} removed.`)}>
                        <Trash2 size={17} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-1 grid max-w-64 grid-cols-2 gap-3" role="group" aria-label={name}>
                    <PlanNumber label="Sets" min={1} value={item.sets} onChange={(value) => updateItem(index, 'sets', value)} />
                    <PlanNumber label="Reps" min={1} value={item.reps} onChange={(value) => updateItem(index, 'reps', value)} />
                  </div>
                </li>
              )
            })}
          </ol>
          <button type="button" onClick={() => setDialog('add')}
            className={`${quiet} w-full justify-start rounded-t-none border-t border-border px-4 sm:px-5`}>
            <Plus size={18} aria-hidden="true" /> Add exercise
          </button>
        </section>
        <button type="button" className={quiet} onClick={() => setDialog('restore')}>Restore starter plan</button>
      </div>
      <p className="sr-only" role="status">{status}</p>
      {dialog === 'add' && (
        <ExerciseSearch items={plan.items} onClose={() => setDialog(null)} onChoose={async (exerciseId) => {
          if (await changePlan({ items: [...plan.items, { exerciseId, sets: 1, reps: 8 }] }, `${exerciseName(exerciseId)} added.`)) setDialog(null)
        }} />
      )}
      {dialog === 'restore' && (
        <Sheet title="Restore the starter plan?" onClose={() => setDialog(null)}>
          <p className="mb-4 text-[15px] text-ink-secondary">This resets the name, warm-up and exercises for both versions.</p>
          <button type="button" className={primary} onClick={async () => {
            if (await save(() => STARTER, 'Starter plan restored.')) setDialog(null)
          }}>Restore starter plan</button>
          <button type="button" className={`${quiet} mt-1 w-full`} onClick={() => setDialog(null)}>Cancel</button>
        </Sheet>
      )}
    </>
  )
}
