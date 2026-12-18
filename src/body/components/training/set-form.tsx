import { useState, type FormEvent } from 'react'
import { Dial } from './dial'
import { focus, primary } from './styles'
import { SwipeHint, useCard } from './swipe-card'
import { parseTrainingNumber, weightStep, type SetValues } from '@/body/lib/training'

export function SetForm({ initial, stepLb, onDone, swipe = false }: {
  initial: SetValues; stepLb: number; swipe?: boolean; onDone: (set: SetValues) => void | Promise<void>
}) {
  const [weight, setWeight] = useState(initial.weight === null ? '' : String(initial.weight))
  const [reps, setReps] = useState(String(initial.reps))
  const [repsLeft, setRepsLeft] = useState(initial.repsLeft)
  const [submitted, setSubmitted] = useState(false)
  const parsedWeight = parseTrainingNumber(weight)
  const parsedReps = parseTrainingNumber(reps)
  const invalidWeight = weight.trim() !== '' && parsedWeight === null
  const invalidReps = parsedReps === null || !Number.isSafeInteger(parsedReps)
  const step = weightStep(stepLb, initial.unit)
  const showWeight = step > 0 || initial.weight !== null

  const card = useCard()
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (invalidWeight || invalidReps || parsedReps === null || saving) return
    setSaving(true)
    if (swipe) await card?.leave()
    await onDone({ weight: parsedWeight, unit: initial.unit, reps: parsedReps, repsLeft })
    // Still here: there's another set, or it couldn't be saved.
    if (swipe) card?.back()
    setSaving(false)
  }

  return (
    <form onSubmit={submit} noValidate data-invalid={invalidWeight || invalidReps || undefined} className="space-y-3">
      <div className={showWeight ? 'grid grid-cols-[1.35fr_1fr] gap-2' : 'mx-auto max-w-56'}>
        {showWeight && <Dial label={`Weight (${initial.unit})`} text={weight} onChange={setWeight} step={step || 1}
          decimal invalid={submitted && invalidWeight} />}
        <Dial label="Reps" text={reps} onChange={setReps} step={1} invalid={submitted && invalidReps} />
      </div>
      <fieldset>
        <legend className="text-[15px] font-semibold text-ink">Reps left <span className="font-normal text-ink-muted">(optional)</span></legend>
        <div className="mt-1.5 grid grid-cols-6 gap-1.5 ">
          {[0, 1, 2, 3, 4, 5].map((value) => (
            <button key={value} type="button" aria-pressed={value === repsLeft} aria-label={value === 5 ? '5 or more reps left' : `${value} reps left`}
              onClick={() => setRepsLeft(value === repsLeft ? null : value)}
              className={`min-h-11 min-w-0 rounded-xl border text-[16px] font-semibold tabular-nums ${focus} ${value === repsLeft
                ? 'border-accent bg-accent text-accent-ink' : 'border-border bg-surface-2 text-ink hover:bg-surface-2'}`}>
              {value === 5 ? '5+' : value}
            </button>
          ))}
        </div>
      </fieldset>
      {submitted && (invalidReps || invalidWeight) && (
        <p role="alert" className="text-[15px] text-critical">
          {invalidWeight ? 'Enter a weight of zero or more, or leave it blank.' : 'Enter reps as a whole number of zero or more.'}
        </p>
      )}
      <div>
        <button type="submit" className={`${primary} min-h-14 text-[18px]`}>Done</button>
        {swipe && <SwipeHint />}
      </div>
    </form>
  )
}
