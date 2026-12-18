import { needsReason, reviewReady, reviewSuggestions, steadyWeeks, suggest, welcomeBack } from '@/body/lib/coach'
import type { LoggedSet, Profile, Rec, Review } from '@/body/types'
import { check } from './check'

const monday = '2026-12-14'
const sunday = new Date(2026, 11, 20, 17)
const base: Omit<LoggedSet, 'at' | 'id'> = { exerciseId: 'chest-press', weight: 100, unit: 'lb', reps: 8, repsLeft: 3 }
function visit(date: string, changes: Partial<LoggedSet> = {}, id = date): Rec<'workout'> {
  const at = `${date}T15:00:00Z`
  const set = { ...base, ...changes, id: `${id}-set`, at }
  return { id, updatedAt: at, routineId: 'starter', name: 'Test workout', date, kind: 'full', startedAt: at, finishedAt: at,
    warmupDone: true, warmupMinutes: 5, feel: null, items: [{ exerciseId: set.exerciseId, reps: 8, sets: 1 }], sets: [set] }
}
const profile: Profile = { goal: 'habit', goalNote: '', weeklyTarget: 2, likelyDays: [], likelyTime: '10:00', birthday: '1991-06-01', gender: '',
  bodyModel: 'male', heightCm: 180, weightUnit: 'lb', lengthUnit: 'in', safetyFlag: false, completedAt: '2026-11-13T12:00:00Z' }
const a = visit('2026-12-15')
const b = visit('2026-12-18')
const outcomes = (workouts: Rec<'workout'>[], unit: 'lb' | 'kg' = 'lb') =>
  suggest(workouts, monday, unit).map(({ action, to }) => [action, to])

check('Sunday before five keeps the last completed review', reviewReady(new Date(2026, 11, 20, 16, 59)).weekStart, '2026-12-07')
check('Sunday at five starts the new review', reviewReady(sunday).weekStart, monday)
check('Monday keeps the Sunday review', reviewReady(new Date(2026, 11, 21, 0)).weekStart, monday)
check('exactly two qualifying visits offer one step', outcomes([b, a]), [['increase', 105]])
check('review ignores unfinished or later workouts', outcomes([a, { ...b, finishedAt: null }, visit('2026-12-21')]), [])
check('several logged sets in one workout remain one visit', outcomes([{ ...a, sets: [...a.sets, { ...a.sets[0], id: 'extra' }] }]), [])
check('uses the best set and its own effort', outcomes([a, { ...b, sets: [{ ...b.sets[0], id: 'shorter', reps: 6 }, ...b.sets] }]), [['increase', 105]])
check('unrecorded effort blocks an increase', outcomes([a, visit(b.date, { repsLeft: null })]), [])
check('unrecorded weight blocks an increase', outcomes([a, visit(b.date, { weight: null })]), [])
check('a changed weight blocks an increase', outcomes([a, visit(b.date, { weight: 101 })]), [])
check('a zero catalog step blocks an increase in kilograms too', outcomes([visit(a.date, { exerciseId: 'plank' }), visit(b.date, { exerciseId: 'plank' })], 'kg'), [])
check('the only available lb step is allowed at a light starting load', outcomes([visit(a.date, { weight: 10 }), visit(b.date, { weight: 10 })]), [['increase', 15]])
check('chooses the nearest sensible kg increment', outcomes([visit(a.date, { weight: 50, unit: 'kg' }), visit(b.date, { weight: 50, unit: 'kg' })], 'kg'), [['increase', 52.5]])
check('converts before comparing physical loads', outcomes([a, visit(b.date, { weight: 100 / 2.2046226218, unit: 'kg' })]), [['increase', 105]])
check('two visits with missed reps mean a lighter load', outcomes([visit(a.date, { reps: 5 }), visit(b.date, { reps: 7 })]), [['ease', 90]])
check('stay at an already light load after two misses', outcomes([visit(a.date, { reps: 5, weight: 5 }), visit(b.date, { reps: 7, weight: 5 })]), [['hold', 5]])
check('one miss does not prompt a change', outcomes([a, visit(b.date, { reps: 7 })]), [])
check('at fourteen calendar days away, ease', outcomes([visit('2026-12-06')]), [['ease', 90]])
check('very old exercises do not prompt another re-entry suggestion', outcomes([visit('2026-11-29')]), [])
check('a recent return after two weeks does not qualify for an increase', outcomes([visit('2026-12-04'), b]), [['ease', 90]])
check('an assisted increase reduces assistance', outcomes([visit(a.date, { exerciseId: 'assisted-pull-up' }), visit(b.date, { exerciseId: 'assisted-pull-up' })]), [['increase', 95]])
check('an assisted ease adds assistance', outcomes([visit(a.date, { exerciseId: 'assisted-pull-up', reps: 6 }), visit(b.date, { exerciseId: 'assisted-pull-up', reps: 7 })]), [['ease', 110]])
check('no assisted increase below zero', outcomes([visit(a.date, { exerciseId: 'assisted-pull-up', weight: 0 }), visit(b.date, { exerciseId: 'assisted-pull-up', weight: 0 })]), [])

const skipped: Review = { weekStart: monday, reason: null, note: '', reasonDone: true, suggestions: [] }
check('eligible below-goal week asks why', needsReason([a], profile, null, sunday))
check('short workouts count equally for the goal', needsReason([a, { ...b, kind: 'short' }], profile, null, sunday), false)
check('no prompt in setup week', needsReason([], { ...profile, completedAt: '2026-12-14T12:00:00' }, null, sunday), false)
check('skipping stays skipped for the week', needsReason([], profile, skipped, sunday), false)
check('a reason from an older review does not decide the latest', needsReason([], profile, { ...skipped, weekStart: '2026-12-07' }, sunday))
const decided = { ...suggest([a, b], monday, 'lb')[0], decision: 'declined' as const, decidedAt: sunday.toISOString() }
const saved = [{ ...skipped, id: monday, updatedAt: sunday.toISOString(), suggestions: [decided] }]
check('a decided suggestion stays fixed after corrections and a unit change', reviewSuggestions([], saved, monday, 'kg'), [decided])
check('an undecided suggestion can disappear after a correction', reviewSuggestions([], [{ ...saved[0], suggestions: suggest([a, b], monday, 'lb') }], monday, 'lb'), [])
check('a decided suggestion does not repeat in the next review from the same visits', reviewSuggestions([a, b], saved, '2026-12-21', 'lb'), [])
check('new visits can produce a new suggestion', reviewSuggestions([a, b, visit('2026-12-23')], saved, '2026-12-21', 'lb').length, 1)

const steady = [a, b, ...['2026-12-08', '2026-12-10', '2026-12-01', '2026-12-03', '2026-11-24', '2026-11-26'].map((date) => visit(date))]
check('four completed weeks at target', steadyWeeks(steady, profile, sunday), 4)
check('an unmet latest week ends the run', steadyWeeks(steady.slice(1), profile, sunday), 0)
check('the active week does not end the last completed run', steadyWeeks(steady, profile, new Date(2026, 11, 22)), 4)
check('welcome back on a seven-calendar-day gap', welcomeBack([visit('2026-12-11'), b], sunday))
check('no welcome back after a gap of six days', welcomeBack([visit('2026-12-12'), b], sunday), false)
check('a first visit has no return gap', welcomeBack([b], sunday), false)

const laterSameWeight = visit('2026-12-18', { reps: 8, repsLeft: null }, 'latest')
check('a latest visit with missing effort breaks the two-visit streak',
  outcomes([b, a, { ...laterSameWeight, finishedAt: '2026-12-18T16:00:00Z' }]), [])
check('an old profile without a setup date does not break review',
  (() => { try { return needsReason([], { ...profile, completedAt: undefined! }, null, sunday) } catch { return 'threw' } })(), false)
