import { CalendarDays, Check, Dumbbell, Flame, TrendingUp, type LucideIcon } from 'lucide-react'
import { Field, control, focus } from '@/body/components/measure/fields'
import { ParentNote } from '@/body/components/measure/profile-fields'
import { Dial } from '@/body/components/training/dial'
import { decimal, plausible, positive, type ProfileDraft } from '@/body/lib/measure'
import { ageOn } from '@/body/lib/week'
import type { GoalKind, LengthUnit, WeightUnit } from '@/body/types'
import { Segmented } from '@/components/ui/segmented'
import { WEEKDAY_NAMES, type DayKey } from '@/lib/dates'
import { cn } from '@/lib/utils'

type Option<T> = { value: T; label: string; icon?: LucideIcon }

function ChoiceRows<T extends string>({ options, value, onPick }: {
  options: readonly Option<T>[]; value: string; onPick: (value: T) => void
}) {
  return (
    <div className="grid gap-1.5">
      {options.map(({ value: choice, label, icon: Icon }) => {
        const selected = value === choice
        return (
          <button key={choice} type="button" aria-pressed={selected} onClick={() => onPick(choice)}
            className={cn('flex min-h-12 items-center gap-3 rounded-xl border px-3 text-left text-[15px] font-semibold text-ink',
              focus, selected ? 'border-accent bg-surface-2' : 'border-border-strong hover:bg-surface-2')}>
            {Icon && <Icon size={19} className={selected ? 'text-accent' : 'text-ink-secondary'} aria-hidden="true" />}
            <span className="flex-1">{label}</span>
            {selected && <Check size={19} className="text-accent" aria-hidden="true" />}
          </button>
        )
      })}
    </div>
  )
}

const GOALS: readonly Option<GoalKind>[] = [
  { value: 'habit', label: 'Build the gym habit', icon: CalendarDays },
  { value: 'strength', label: 'Get stronger', icon: Dumbbell },
  { value: 'muscle', label: 'Build muscle', icon: TrendingUp },
  { value: 'fat_loss', label: 'Lose body fat', icon: Flame },
]

const GENDERS = [
  { value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other' },
] as const

const MODELS = [{ value: 'male', label: 'Male body' }, { value: 'female', label: 'Female body' }] as const

export function GoalAnswer({ value, onPick }: { value: string; onPick: (value: GoalKind) => void }) {
  return <ChoiceRows options={GOALS} value={value} onPick={onPick} />
}

export function GenderAnswer({ value, onPick }: { value: string; onPick: (value: 'male' | 'female' | 'other') => void }) {
  return <ChoiceRows options={GENDERS} value={value} onPick={onPick} />
}

export function ModelAnswer({ value, onPick }: { value: string; onPick: (value: 'male' | 'female') => void }) {
  return <ChoiceRows options={MODELS} value={value} onPick={onPick} />
}

export function BirthdayAnswer({ value, today, onChange }: { value: DayKey; today: DayKey; onChange: (value: DayKey) => void }) {
  const age = ageOn(value, today)
  return (
    <>
      <Field label="Birthday" type="date" autoComplete="bday" max={today} value={value} onChange={(event) => onChange(event.target.value)} />
      <p className="text-[15px] text-ink-secondary">Used for your body fat estimate and to keep suggestions safe.</p>
      {age >= 1 && age < 18 && <ParentNote />}
    </>
  )
}

type ProfileFields = { profile: ProfileDraft; update: (patch: Partial<ProfileDraft>) => void }
const UNITS = [{ value: 'in', label: 'US' }, { value: 'cm', label: 'Metric' }] as const

export function HeightAnswer({ profile, update, changeUnits }: ProfileFields & { changeUnits: (unit: LengthUnit) => void }) {
  return (
    <>
      <Segmented kind="radios" label="Units" value={profile.lengthUnit} options={UNITS} onChange={changeUnits} />
      {profile.lengthUnit === 'cm' ? (
        <Dial key="cm" label="Height (cm)" text={profile.cm} onChange={(cm) => update({ cm })} step={1} decimal />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Dial label="Height: feet" text={profile.feet} onChange={(feet) => update({ feet })} step={1} />
          <Dial label="Height: inches" text={profile.inches} onChange={(text) => {
            const value = decimal(text)
            if (text === '' || Number.isFinite(value)) update({ inches: value > 11 ? '11' : text })
          }} step={1} decimal />
        </div>
      )}
    </>
  )
}

export function WeightAnswer({ unit, text, onChange }: { unit: WeightUnit; text: string; onChange: (value: string) => void }) {
  const value = decimal(text)
  const warning = positive(value) ? plausible('weight', value, unit) : null
  return (
    <>
      <Dial label={`Weight (${unit})`} text={text} onChange={onChange} step={1} decimal />
      <div aria-live="polite" className="empty:hidden text-[14px] text-ink-secondary">{warning}</div>
    </>
  )
}

const VISIT_DAYS = { 1: [3], 2: [2, 4], 3: [1, 3, 6], 4: [1, 2, 4, 6], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] }
const VISITS = (['1', '2', '3', '4', '5', '6'] as const).map((value) => ({ value, label: value }))
type VisitCount = (typeof VISITS)[number]['value']
const DAYS = [1, 2, 3, 4, 5, 6, 0]

export function WeekAnswer({ profile, update, daysEdited, editDays }: ProfileFields & {
  daysEdited: boolean; editDays: (days: number[]) => void
}) {
  return (
    <>
      <div>
        <p className="mb-1 text-[14px] font-semibold text-ink-secondary">Visits per week</p>
        <Segmented kind="radios" label="Visits per week" value={String(profile.weeklyTarget) as VisitCount} options={VISITS}
          className="overflow-x-auto [&>button]:min-w-11" onChange={(value) => update({
            weeklyTarget: Number(value), ...(daysEdited ? {} : { likelyDays: VISIT_DAYS[value] }),
          })} />
      </div>
      <fieldset>
        <legend className="pb-1 text-[14px] font-semibold text-ink-secondary">Likely gym days</legend>
        <div className="flex flex-wrap gap-1">
          {DAYS.map((day) => {
            const selected = profile.likelyDays.includes(day)
            return (
              <button key={day} type="button" aria-label={WEEKDAY_NAMES[day]} aria-pressed={selected}
                onClick={() => editDays(DAYS.filter((d) => d === day ? !selected : profile.likelyDays.includes(d)))}
                className={cn('h-11 w-11 rounded-xl border text-[14px] font-semibold', focus,
                  selected ? 'border-accent bg-accent text-accent-ink' : 'border-border-strong text-ink-secondary hover:bg-surface-2')}>
                {WEEKDAY_NAMES[day].slice(0, 3)}
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-[14px] text-ink-muted">Visits count on any day.</p>
      </fieldset>
      <label className="flex items-center justify-between gap-3 text-[14px] font-semibold text-ink-secondary">
        Likely gym time
        <input type="time" value={profile.likelyTime} onChange={(event) => update({ likelyTime: event.target.value })}
          className={cn(control, 'w-auto font-normal')} />
      </label>
    </>
  )
}

export function SafetyAnswer({ flagged }: { flagged: boolean }) {
  if (flagged) return <p role="status" className="rounded-xl bg-surface-2 p-3 text-[15px] font-semibold text-ink">
    Please check with your doctor before you start.
  </p>

  return (
    <ul className="list-disc space-y-1 pl-5 text-[15px] text-ink-secondary">
      <li>A heart condition or another long-term condition</li>
      <li>Chest pain or dizziness during activity</li>
      <li>A current injury or pain</li>
      <li>Pregnancy or a recent birth</li>
      <li>Advice from your doctor to limit exercise</li>
    </ul>
  )
}
