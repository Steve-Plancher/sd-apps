import { CalendarCheck, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EXERCISE_BY_ID } from '@/body/data/exercises'
import { isAssisted, needsReason, reviewReady, reviewSuggestions, steadyWeeks } from '@/body/lib/coach'
import { reviewDateLabel, sampleCount } from '@/body/lib/progress'
import { tidy } from '@/body/lib/units'
import { visitsInWeek } from '@/body/lib/week'
import { useRecords, useStore } from '@/body/store'
import type { MissReason, Profile, Rec, Review, Suggestion } from '@/body/types'
import { button, input, panel, primary } from './ui'

const REASONS: Record<MissReason, string> = { tired: 'Tired', work: 'Work', sick: 'Sick', sore: 'Sore', other: 'Other' }

export function WeeklyReview({ workouts, profile, now }: { workouts: Rec<'workout'>[]; profile: Profile | null; now: Date }) {
  const reviews = useRecords('review')
  if (!profile) return null
  const { weekStart } = reviewReady(now)
  return <ReviewCard key={weekStart} weekStart={weekStart} workouts={workouts} profile={profile} now={now} reviews={reviews} />
}

function ReviewCard({ weekStart, workouts, profile, now, reviews }: {
  weekStart: string; workouts: Rec<'workout'>[]; profile: Profile; now: Date; reviews: Rec<'review'>[]
}) {
  const store = useStore()
  const [reason, setReason] = useState<MissReason | null>(null)
  const [note, setNote] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const review = reviews.find((r) => r.id === weekStart) ?? null
  const ask = needsReason(workouts, profile, review, now)
  const suggestions = useMemo(() => reviewSuggestions(workouts, reviews, weekStart, profile.weightUnit),
    [workouts, reviews, weekStart, profile.weightUnit])
  const weeks = steadyWeeks(workouts, profile, now)
  const count = visitsInWeek(workouts, weekStart).length

  if (!ask && !count && !suggestions.length && !review?.reasonDone) return null

  async function save(change: (current: Review, liveWorkouts: Rec<'workout'>[], liveProfile: Profile, now: Date) => Review | null, message: string) {
    const currentTime = new Date()
    const liveProfile = (await store.latest('profile'))[0]
    if (!liveProfile || reviewReady(currentTime).weekStart !== weekStart) return
    const liveReviews = await store.latest('review')
    const liveWorkouts = await store.latest('workout')
    const next = reviewSuggestions(liveWorkouts, liveReviews, weekStart, liveProfile.weightUnit)
    const saved = await store.update('review', weekStart, (review) => {
      const suggestions = [...(review?.suggestions ?? []).filter((item) => item.decision),
        ...next.filter((item) => !item.decision && !review?.suggestions.some((stored) => stored.exerciseId === item.exerciseId && stored.decision))]
      return change({ weekStart, reason: null, note: '', reasonDone: false, ...review, suggestions }, liveWorkouts, liveProfile, currentTime)
    })
    setAnnouncement(saved ? message : store.error ? 'The review could not be saved on this device.' : 'The review has changed. Check it again.')
  }

  function answer(selected: MissReason | null) {
    save((current, liveWorkouts, liveProfile, currentTime) => needsReason(liveWorkouts, liveProfile, current, currentTime)
      ? { ...current, reason: selected, note: selected ? note.trim() : '', reasonDone: true } : null,
    selected ? 'Answer saved.' : 'Question skipped.')
  }

  function decide(shown: Suggestion, decision: NonNullable<Suggestion['decision']>) {
    const decidedAt = new Date().toISOString()
    save((current) => {
      const match = current.suggestions.find((item) => item.exerciseId === shown.exerciseId && !item.decision &&
        item.action === shown.action && item.unit === shown.unit && item.from === shown.from && item.to === shown.to)
      return match ? { ...current, suggestions: current.suggestions.map((item) => item === match ? { ...item, decision, decidedAt } : item) } : null
    }, decision === 'accepted' ? 'Suggestion accepted.' : 'Kept the same.')
  }

  return <section aria-labelledby="weekly-review-title" className={`${panel} mb-5 p-4 split:p-5`}>
    <div className="flex items-start gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-accent"><CalendarCheck size={20} aria-hidden="true" /></span>
      <div>
        <h2 id="weekly-review-title" className="text-[18px] font-bold text-ink">Weekly review</h2>
        <p className="text-[14px] text-ink-secondary">{reviewDateLabel(weekStart)} · {count} of {sampleCount(profile.weeklyTarget, 'visit')}</p>
      </div>
    </div>
    {ask && <form className="mt-4 border-t border-border pt-4" onSubmit={(e) => { e.preventDefault(); if (reason) answer(reason) }}>
      <fieldset>
        <legend className="font-bold text-ink">What got in the way?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(Object.entries(REASONS) as [MissReason, string][]).map(([value, label]) => <label key={value}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong px-3 text-[15px] text-ink has-checked:border-accent has-checked:bg-surface-2 focus-within:outline-2 focus-within:outline-accent`}>
            <input type="radio" name="miss-reason" value={value} checked={reason === value} onChange={() => setReason(value)} className="accent-accent" /> {label}
          </label>)}
        </div>
      </fieldset>
      <label className="mt-3 grid gap-1 text-[14px] font-semibold text-ink-secondary">Note (optional)
        <textarea rows={2} className={`${input} py-2`} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={!reason} className={primary}>Save answer</button>
        <button type="button" onClick={() => answer(null)} className={button}>Skip</button>
      </div>
    </form>}
    {review?.reasonDone && <p className="mt-3 text-[14px] text-ink-secondary">{review.reason ? 'Answer saved.' : 'Question skipped.'}</p>}
    {suggestions.length > 0 && <ul aria-label="Weight suggestions" className="mt-4 divide-y divide-border border-t border-border">
      {suggestions.map((item) => <li key={item.exerciseId} className="py-3 last:pb-0"><SuggestionRow item={item} onDecide={decide} /></li>)}
    </ul>}
    {weeks >= 4 && <p className="mt-4 rounded-xl bg-surface-2 px-3 py-2 text-[15px] text-ink-secondary">
      You’ve met your goal for {weeks} weeks in a row. If you feel ready, try one extra set or five more minutes of cardio.
    </p>}
    <p role="status" className="sr-only">{announcement}</p>
  </section>
}

function SuggestionRow({ item, onDecide }: { item: Suggestion; onDecide: (item: Suggestion, decision: 'accepted' | 'declined') => void }) {
  const name = EXERCISE_BY_ID[item.exerciseId]?.name ?? item.exerciseId
  const assisted = isAssisted(item.exerciseId)
  const target = item.action === 'hold' ? `Stay at ${tidy(item.from)} ${item.unit}` : null
  return <>
    <h3 className="font-bold text-ink">{name}</h3>
    <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[15px] text-ink">
      {target ?? <>{tidy(item.from)} {item.unit}<ChevronRight size={15} aria-label="to" />{tidy(item.to)} {item.unit}</>}
      {assisted && ' assistance'}
    </p>
    <p className="mt-0.5 text-[14px] text-ink-secondary">{item.why}</p>
    {item.decision ? <p className="mt-2 text-[14px] font-semibold text-accent">{item.decision === 'accepted' ? 'Accepted' : 'Kept the same'}</p>
      : <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={primary} aria-label={`Accept suggestion for ${name}`} onClick={() => onDecide(item, 'accepted')}>Accept</button>
        <button type="button" className={button} aria-label={`Keep the same for ${name}`} onClick={() => onDecide(item, 'declined')}>Keep the same</button>
      </div>}
  </>
}
