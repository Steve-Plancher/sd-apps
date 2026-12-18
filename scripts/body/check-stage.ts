import { agoLabel, areasOf, lastTrained, recentGlow, todayLine, visitMinutes } from '@/body/lib/home'
import { buildTimeline, timelineAt } from '@/body/lib/timeline'
import { isNewBest } from '@/body/lib/training'
import { STARTER } from '@/body/data/starter'
import type { Rec } from '@/body/types'
import { check } from './check'

const now = new Date(2026, 11, 18, 12)
const iso = (day: number, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString()
const visit = (day: number, exerciseId: string, weight: number | null, over: Partial<Rec<'workout'>> = {}): Rec<'workout'> => ({
  id: `w${day}`, updatedAt: iso(day), routineId: 'starter', name: 'Starter', date: `2026-12-${String(day).padStart(2, '0')}`, kind: 'full',
  startedAt: iso(day, 12), finishedAt: iso(day, 12, 40), warmupDone: true, warmupMinutes: 5, items: STARTER.items,
  sets: [{ id: `s${day}`, exerciseId, weight, unit: 'lb', reps: 8, repsLeft: null, at: iso(day) }], feel: null, ...over })

// Recent training.
const glow = recentGlow(lastTrained([visit(17, 'chest-press', 50), visit(15, 'leg-press', 90), visit(10, 'cable-row', 40)], now), now)
check('trained yesterday glows more than three days ago, and a week ago not at all', [Number(glow.chest!.toFixed(2)), glow.quads ?? 0, glow.lats ?? 0], [0.67, 0, 0])
check('helpers do not count as trained', glow.triceps ?? 0, 0)
check('unknown exercises and future sets are ignored', lastTrained([visit(17, 'constructor', 1), visit(20, 'chest-press', 1)], now), {})
check('days ago follow the calendar, not 24-hour blocks', [agoLabel(new Date(2026, 11, 17, 23, 50).getTime(), now), agoLabel(new Date(2026, 11, 18, 1).getTime(), now),
  agoLabel(new Date(2026, 11, 14, 9).getTime(), now)], ['Trained yesterday', 'Trained today', '4 days ago'])

// Today's line.
const routine = { ...STARTER, id: 'starter' }
const line = (workouts: Rec<'workout'>[], open: Rec<'workout'> | null = null, target = 3) => todayLine({ open, routine, workouts, target, today: '2026-12-18' })
check('the plan in words', areasOf(STARTER.items), 'Legs, chest and back')
check('one area, none, and everything', [areasOf([{ exerciseId: 'plank', sets: 1, reps: 1 }]), areasOf([{ exerciseId: 'gone', sets: 1, reps: 1 }]),
  areasOf(['leg-press', 'chest-press', 'cable-row', 'shoulder-press', 'cable-curl'].map((exerciseId) => ({ exerciseId, sets: 1, reps: 8 })))], ['Core', '', 'Full body'])
check('minutes: a guess, then what it really takes', [visitMinutes(routine, []), visitMinutes(routine, [10, 11, 12].map((d) => visit(d, 'leg-press', 90)))], [20, 40])
check('a new person', line([]), { title: 'Legs, chest and back.', detail: 'About 20 minutes.' })
check('the visit that completes the week', line([visit(14, 'leg-press', 90), visit(16, 'leg-press', 90)]).detail, 'About 20 minutes to finish your week.')
check('after training today', line([visit(18, 'leg-press', 90)]).title, 'Done for today.')
check('goal reached earlier in the week', line([14, 15, 16].map((d) => visit(d, 'leg-press', 90))).title, 'You hit your week.')
check('an open visit comes first', line([], visit(18, 'leg-press', 90, { finishedAt: null })), { title: 'Pick up where you left off.', detail: '3 of 4 exercises to go.' })

// New bests.
const best = (weight: number | null, unit: 'lb' | 'kg' = 'lb', id = 'leg-press', history = [visit(10, 'leg-press', 100), visit(12, 'leg-press', 90)]) =>
  isNewBest({ exerciseId: id, weight, unit, reps: 8 }, history)
check('a new best is heavier than all before', [best(105), best(100), best(95), best(null)], [true, false, false, false])
check('a new best compares across units', [best(45, 'kg'), best(46, 'kg')], [false, true])
check('the first time, and help on pull-ups, are no record', [best(50, 'lb', 'chest-press'), best(60, 'lb', 'assisted-pull-up', [visit(10, 'assisted-pull-up', 50)])], [false, false])

// Looking back.
const reading = (site: Rec<'reading'>['site'], date: string, value: number, unit: Rec<'reading'>['unit']): Rec<'reading'> => ({ id: `${site}${date}${value}`, updatedAt: `${date}T12:00:00Z`, site, value, unit, date })
const t = buildTimeline([visit(10, 'leg-press', 100), visit(14, 'leg-press', 110)], [reading('weight', '2026-12-08', 200, 'lb'), reading('weight', '2026-12-18', 198, 'lb'),
  reading('waist', '2026-12-08', 40, 'in'), reading('waist', '2026-12-18', 39, 'in'), reading('waist', '2026-12-30', 10, 'in')], 'lb', '2026-12-18')!
check('the timeline runs from the first record to today', [t.start, t.days, t.visits], ['2026-12-08', 10, [2, 6]])
const mid = timelineAt(t, 5)
check('numbers are the last real entry', [mid.date, mid.weight, mid.visits, mid.lift], ['2026-12-13', 200, 1, 100])
check('the shape moves smoothly between readings', Number((mid.tapeCm.waist! / 2.54).toFixed(2)), 39.5)
check('the ends hold', [timelineAt(t, -5).date, timelineAt(t, 99).date, timelineAt(t, 99).weight, timelineAt(t, 0).lift], ['2026-12-08', '2026-12-18', 198, null])
check('one day is not a timeline', [buildTimeline([], [], 'lb', '2026-12-18'), buildTimeline([visit(18, 'leg-press', 90)], [], 'lb', '2026-12-18')], [null, null])
