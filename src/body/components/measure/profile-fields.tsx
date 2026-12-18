import type { ReactNode } from 'react'
import { Field, SelectField, focus } from '@/body/components/measure/fields'
import { heightInCm, positive, type ProfileDraft } from '@/body/lib/measure'
import { convertLength } from '@/body/lib/units'
import { ageOn, dayKey } from '@/body/lib/week'
import type { GoalKind } from '@/body/types'
import { WEEKDAY_NAMES } from '@/lib/dates'

type Props = { draft: ProfileDraft; update: (patch: Partial<ProfileDraft>) => void }

const GOALS: Record<GoalKind, string> = {
  habit: 'Build the gym habit',
  strength: 'Get stronger',
  muscle: 'Build muscle',
  fat_loss: 'Lose body fat',
}
const DAYS = [1, 2, 3, 4, 5, 6, 0]

export function GoalFields({ draft, update }: Props) {
  return (
    <>
      <SelectField label="Main goal" value={draft.goal} onChange={(goal) => update({ goal })}>
        {Object.entries(GOALS).map(([goal, label]) => <option key={goal} value={goal}>{label}</option>)}
      </SelectField>
      <Field label="Goal note (optional)" value={draft.goalNote} onChange={(e) => update({ goalNote: e.target.value })} />
    </>
  )
}

export function ScheduleFields({ draft, update }: Props) {
  return (
    <>
      <SelectField label="Visits per week" value={String(draft.weeklyTarget)} onChange={(value) => update({ weeklyTarget: Number(value) })}>
        {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
      </SelectField>
      <fieldset>
        <legend className="pb-1 text-[14px] font-semibold text-ink-secondary">Likely gym days</legend>
        <div className="flex flex-wrap gap-1.5">
          {DAYS.map((day) => {
            const selected = draft.likelyDays.includes(day)
            return (
              <button key={day} type="button" aria-label={WEEKDAY_NAMES[day]} aria-pressed={selected}
                onClick={() => update({ likelyDays: DAYS.filter((d) => d === day ? !selected : draft.likelyDays.includes(d)) })}
                className={`h-11 min-w-11 rounded-xl border px-1.5 text-[14px] font-semibold ${focus} ${selected ? 'border-accent bg-accent text-accent-ink' : 'border-border-strong text-ink-secondary hover:bg-surface-2'}`}>
                {WEEKDAY_NAMES[day].slice(0, 3)}
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-[14px] text-ink-muted">Visits count on any day.</p>
      </fieldset>
      <Field label="Likely gym time" type="time" value={draft.likelyTime} onChange={(e) => update({ likelyTime: e.target.value })} />
    </>
  )
}

export function ParentNote() {
  return <p className="rounded-xl bg-surface-2 p-3 text-[15px] text-ink-secondary">Please use Body with a parent or doctor.</p>
}

const GENDERS = [['male', 'Male'], ['female', 'Female'], ['other', 'Other']] as const
const UNITS = [['in', 'lb', 'US: lb, ft, in'], ['cm', 'kg', 'Metric: kg, cm']] as const

function Choices({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="py-1 text-[14px] font-semibold text-ink-secondary">{label}</legend>
      <div className="flex gap-2">{children}</div>
    </fieldset>
  )
}

function Choice({ on, onPick, children }: { on: boolean; onPick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onPick}
      className={`min-h-11 flex-1 rounded-xl border px-2 text-[15px] font-semibold ${focus} ${on ? 'border-accent bg-accent text-accent-ink' : 'border-border-strong text-ink hover:bg-surface-2'}`}>
      {children}
    </button>
  )
}

export function PersonalFields({ draft, update }: Props) {
  const today = dayKey()
  const age = ageOn(draft.birthday, today)

  /** Switching units converts the height already entered. */
  function changeUnits(lengthUnit: ProfileDraft['lengthUnit'], weightUnit: ProfileDraft['weightUnit']) {
    if (lengthUnit === draft.lengthUnit) return
    const cm = heightInCm(draft.lengthUnit, draft.cm, draft.feet, draft.inches)
    const inches = Math.round(convertLength(cm, 'cm', 'in'))
    update({
      lengthUnit, weightUnit,
      ...(positive(cm) && (lengthUnit === 'cm' ? { cm: String(Math.round(cm)) }
        : { feet: String(Math.floor(inches / 12)), inches: String(inches % 12) })),
    })
  }

  return (
    <>
      <Choices label="Gender">
        {GENDERS.map(([gender, label]) => (
          <Choice key={gender} on={draft.gender === gender}
            onPick={() => update({ gender, bodyModel: gender === 'other' ? '' : gender })}>{label}</Choice>
        ))}
      </Choices>
      {draft.gender === 'other' && (
        <Choices label="Which 3D body should the app show?">
          <Choice on={draft.bodyModel === 'male'} onPick={() => update({ bodyModel: 'male' })}>Male body</Choice>
          <Choice on={draft.bodyModel === 'female'} onPick={() => update({ bodyModel: 'female' })}>Female body</Choice>
        </Choices>
      )}
      <Field label="Birthday" type="date" autoComplete="bday" min="1905-01-01" max={today} value={draft.birthday}
        onChange={(e) => update({ birthday: e.target.value })} />
      {age >= 1 && age < 18 && <ParentNote />}
      <Choices label="Units">
        {UNITS.map(([length, weight, label]) => (
          <Choice key={length} on={draft.lengthUnit === length} onPick={() => changeUnits(length, weight)}>{label}</Choice>
        ))}
      </Choices>
      {draft.lengthUnit === 'cm' ? (
        <Field label="Height (cm)" inputMode="decimal" value={draft.cm} onChange={(e) => update({ cm: e.target.value })} />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="Height: feet" value={draft.feet} onChange={(feet) => update({ feet, inches: draft.inches || '0' })}>
            <option value="" disabled>Choose</option>
            {[3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n} ft</option>)}
          </SelectField>
          <SelectField label="Height: inches" value={draft.inches} onChange={(inches) => update({ inches })}>
            <option value="" disabled>Choose</option>
            {Array.from({ length: 12 }, (_, n) => <option key={n} value={n}>{n} in</option>)}
          </SelectField>
        </div>
      )}
    </>
  )
}

export function SafetyFields({ draft, update }: Props) {
  return (
    <>
      <p className="text-[15px] font-semibold text-ink">Does any of this apply to you?</p>
      <ul className="list-disc space-y-1 pl-5 text-[15px] text-ink-secondary">
        <li>A heart condition or another long-term condition</li>
        <li>Chest pain or dizziness during activity</li>
        <li>A current injury or pain</li>
        <li>Pregnancy or a recent birth</li>
        <li>Advice from your doctor to limit exercise</li>
      </ul>
      <SelectField label="Your answer" value={draft.safetyFlag === null ? '' : draft.safetyFlag ? 'yes' : 'no'}
        onChange={(answer) => update({ safetyFlag: answer === 'yes' })}>
        <option value="" disabled>Choose an answer</option>
        <option value="no">No</option>
        <option value="yes">Yes</option>
      </SelectField>
      <p role="status" className="text-[15px] font-semibold text-ink">
        {draft.safetyFlag && 'Please check with your doctor before you start.'}
      </p>
    </>
  )
}
