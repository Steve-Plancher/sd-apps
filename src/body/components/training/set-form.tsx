import { Minus, Plus } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { focus, primary, quiet } from './styles'
import { parseTrainingNumber, weightStep, type SetValues } from '@/body/lib/training'

function Stepper({ label, text, onChange, step, decimal = false, invalid = false }: {
  label: string; text: string; onChange: (value: string) => void; step: number; decimal?: boolean; invalid?: boolean
}) {
  const id = useId()
  const value = parseTrainingNumber(text)
  const disabled = text.trim() !== '' && value === null
  const change = (by: number) => onChange(String(Math.max(0, Math.round(((value ?? 0) + by) * 1000) / 1000)))
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block pb-1.5 text-[15px] font-semibold text-ink">{label}</label>
      <div className="flex rounded-xl border border-border bg-surface-0">
        <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} disabled={!value || disabled}
          onClick={() => change(-step)} className={`${quiet} w-11 shrink-0 px-0`}>
          <Minus size={18} aria-hidden="true" />
        </button>
        <input id={id} inputMode={decimal ? 'decimal' : 'numeric'} autoComplete="off" value={text}
          onChange={(event) => onChange(event.target.value)} aria-invalid={invalid || undefined}
          className={`min-h-11 w-full min-w-0 rounded-lg bg-transparent text-center text-[16px] font-bold tabular-nums text-ink ${focus}`}
          placeholder={decimal ? '—' : undefined} />
        <button type="button" aria-label={`Increase ${label.toLowerCase()}`} disabled={disabled}
          onClick={() => change(step)} className={`${quiet} w-11 shrink-0 px-0`}>
          <Plus size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export function SetForm({ initial, stepLb, onDone }: {
  initial: SetValues; stepLb: number; onDone: (set: SetValues) => void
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (invalidWeight || invalidReps || parsedReps === null) return
    onDone({ weight: parsedWeight, unit: initial.unit, reps: parsedReps, repsLeft })
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className={showWeight ? 'grid grid-cols-2 gap-2 sm:gap-4' : 'max-w-56'}>
        {showWeight && <Stepper label={`Weight (${initial.unit})`} text={weight} onChange={setWeight} step={step || 1}
          decimal invalid={submitted && invalidWeight} />}
        <Stepper label="Reps" text={reps} onChange={setReps} step={1} invalid={submitted && invalidReps} />
      </div>
      <fieldset>
        <legend className="text-[15px] font-semibold text-ink">Reps left <span className="font-normal text-ink-muted">(optional)</span></legend>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5 min-[370px]:grid-cols-6 sm:max-w-96">
          {[0, 1, 2, 3, 4, 5].map((value) => (
            <button key={value} type="button" aria-pressed={value === repsLeft} aria-label={value === 5 ? '5 or more reps left' : `${value} reps left`}
              onClick={() => setRepsLeft(value === repsLeft ? null : value)}
              className={`min-h-11 min-w-11 rounded-xl border text-[16px] font-semibold tabular-nums ${focus} ${value === repsLeft
                ? 'border-accent bg-accent text-accent-ink' : 'border-border bg-surface-0 text-ink hover:bg-surface-2'}`}>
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
      <button type="submit" className={primary}>Done</button>
    </form>
  )
}
