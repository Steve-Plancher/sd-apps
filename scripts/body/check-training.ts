import { STARTER, STARTER_ID } from '@/body/data/starter'
import { activeRoutine, nextStep, offersSecondSet, openWorkout, parseTrainingNumber, prefill, startWorkout, toFull, toShort, visitCounts, weightStep } from '@/body/lib/training'
import { tidy } from '@/body/lib/units'
import type { LoggedSet, Rec, Suggestion } from '@/body/types'
import { check } from './check'

const sunday = new Date(2026, 11, 20, 23, 45)
const monday = new Date(2026, 11, 21, 0, 1)
const routine = activeRoutine([])
const workout = startWorkout(routine, sunday)
const lift: LoggedSet = { id: 'set-1', exerciseId: 'leg-press', weight: 90, unit: 'lb', reps: 8, repsLeft: 4, at: '2026-12-20T17:00:00Z' }
const done: Rec<'workout'> = { ...workout, id: 'done', updatedAt: lift.at, finishedAt: '2026-12-20T17:30:00Z', sets: [lift], feel: 'good' }
const open: Rec<'workout'> = { ...workout, id: 'open', updatedAt: lift.at }

check('the default is the starter', routine, { ...STARTER, id: STARTER_ID })
check('the active saved routine wins', activeRoutine([{ ...routine, id: 'custom', name: 'My gym', updatedAt: lift.at }]).name, 'My gym')
check('an inactive routine does not replace the starter', activeRoutine([{ ...routine, active: false, id: 'custom', updatedAt: lift.at }]).id, STARTER_ID)
check('start snapshots the full plan on the local date', [workout.date, workout.items, workout.sets, workout.finishedAt], ['2026-12-20', STARTER.items, [], null])
check('the visit owns a copy of its plan', workout.items[0] !== routine.items[0])
check('finds the open visit among finished visits', openWorkout([done, open])?.id, 'open')
check('none open when all visits finished', openWorkout([done]), null)

const row: LoggedSet = { ...lift, id: 'row-1', exerciseId: 'cable-row' }
const inProgress = { ...open, warmupDone: true, sets: [lift, row] }
const short = toShort(inProgress, routine)
const full = toFull(short, routine)
check('short uses the short plan and keeps logged sets outside it', [short.kind, short.items, short.sets], ['short', STARTER.short.items, [lift, row]])
check('back to full keeps logging, warm-up and original date', [full.kind, full.items, full.sets, full.warmupDone, full.date], ['full', STARTER.items, [lift, row], true, '2026-12-20'])
check('full and short are counted only when finished', visitCounts([done, { ...done, id: 'short', kind: 'short' }, inProgress]), { full: 1, short: 1 })
check('begin with warm-up', nextStep(open, []), 'warmup')
check('short with leg press done goes to chest press', nextStep(short, []), 'chest-press')
check('skipped exercises stay skipped on automatic advance', nextStep(full, ['chest-press']), 'seated-leg-curl')
check('skip the last exercise to reach the summary', nextStep(full, [], 'seated-leg-curl'), 'finish')

const futureSet = { ...lift, weight: 150, at: '2026-12-21T18:00:00Z' }
const second = { ...lift, id: 'set-2', weight: 95, reps: 7, at: '2026-12-20T17:15:00Z' }
const blank = prefill('leg-press', [{ ...open, sets: [lift] }], [], 'lb')
check('ignore unfinished visits when prefilling', blank, { weight: null, reps: null, repsLeft: null, fromDate: null, suggested: false })
const previous = prefill('leg-press', [{ ...done, sets: [second, lift] }, { ...open, sets: [futureSet] }], [], 'kg')
check('last finished set wins by time and converts its weight', [tidy(previous.weight ?? 0), previous.reps, previous.repsLeft, previous.fromDate], ['43.1', 7, 4, '2026-12-20'])
const accepted: Suggestion = { exerciseId: 'leg-press', action: 'increase', from: 90, to: 100, unit: 'lb', why: '', decision: 'accepted', decidedAt: '2026-12-20T18:00:00Z' }
const review: Rec<'review'> = {
  weekStart: '2026-12-14', id: '2026-12-14', updatedAt: lift.at, reason: null, note: '', reasonDone: true,
  suggestions: [accepted, { ...accepted, to: 110, decidedAt: '2026-12-20T18:30:00Z' },
    { ...accepted, to: 120, decision: 'declined', decidedAt: '2026-12-20T19:00:00Z' }],
}
check('latest accepted suggestion replaces weight only', prefill('leg-press', [done], [review], 'lb'),
  { weight: 110, reps: 8, repsLeft: 4, fromDate: '2026-12-20', suggested: true })
check('accepted suggestions at or before the last set no longer apply', prefill('leg-press', [{ ...done, sets: [futureSet] }], [review], 'lb').suggested, false)
check('blank weight stays blank and zero effort is kept', prefill('leg-press', [{ ...done, sets: [{ ...lift, weight: null, repsLeft: 0 }] }], [], 'lb'),
  { weight: null, reps: 8, repsLeft: 0, fromDate: '2026-12-20', suggested: false })

check('no optional second set before the next Body week', offersSecondSet([done], sunday), false)
check('a good finished Sunday visit unlocks the next Monday', offersSecondSet([done], monday))
check('a rough first-week visit takes precedence', offersSecondSet([done, { ...done, id: 'rough', feel: 'rough', date: '2026-12-16' }], monday), false)
check('a rough later week does not change first-week eligibility', offersSecondSet([{ ...done, id: 'rough', feel: 'rough', date: '2026-12-21' }, done], monday))
check('unfinished visits do not establish the first week', offersSecondSet([{ ...open, feel: 'good' }], monday), false)
check('weight steps match common machine increments', [weightStep(10, 'lb'), weightStep(10, 'kg'), weightStep(5, 'kg'), weightStep(0, 'kg')], [10, 5, 2.5, 0])
check('numbers accept commas and periods without treating blank as zero', ['12,5', '.5', '0', '', '1e2', '1,2.3'].map(parseTrainingNumber), [12.5, 0.5, 0, null, null, null])

check('latest edited active routine wins when two are marked active',
  activeRoutine([
    { ...routine, id: 'older', updatedAt: '2026-12-17T12:00:00Z' },
    { ...routine, id: 'newer', updatedAt: '2026-12-18T12:00:00Z' },
  ]).id, 'newer')
check('prefill survives older workout and review records missing collections',
  (() => { try { return prefill('leg-press', [{ ...done, sets: undefined! }], [{ ...review, suggestions: undefined! }], 'lb').weight } catch { return 'threw' } })(), null)
check('a corrected visit date controls which workout is last', prefill('leg-press', [
  { ...done, date: '2026-12-12', sets: [second] },
  { ...done, id: 'newest-day', date: '2026-12-18', sets: [lift] },
], [], 'lb').weight, 90)
