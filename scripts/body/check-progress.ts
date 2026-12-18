import { average, bodyFatSeries, doctorSummary, history, nutritionSeries, parseSetNumber, sizeChange, strengthComparison, strengthVisits, tapeSeries, validRange, visitWeeks, weightSeries, workoutDateIsValid } from '@/body/lib/progress'
import type { Profile, Rec } from '@/body/types'
import { check } from './check'

const today = '2026-12-20'
const reading = (date: string, value: number, unit: 'lb' | 'kg' | 'cm' | 'in', site: Rec<'reading'>['site'] = 'weight', id = date): Rec<'reading'> =>
  ({ id, date, value, unit, site, updatedAt: `${date}T12:00:00Z` })
const readings = [reading('2026-12-10', 100, 'lb'), reading('2026-12-13', 110, 'lb'), reading('2026-12-14', 120 / 2.2046226218, 'kg'),
  reading(today, 130, 'lb'), { ...reading(today, 300, 'lb', 'weight', 'older'), updatedAt: `${today}T10:00:00Z` }]
const weights = weightSeries(readings, 'lb')
check('mixed units normalize and latest same-day reading wins', weights.map(({ value }) => Math.round(value)), [100, 110, 120, 130])
check('moving average includes up to seven calendar days without blank zeroes', weights.map(({ average }) => Math.round(average)), [100, 105, 110, 125])
const tape = tapeSeries([reading('2026-12-15', 30, 'in', 'waist'), reading('2026-12-18', 78.74, 'cm', 'waist')], 'waist', 'in')
check('mixed length units describe size change', sizeChange(tape, 'in'), '+1 in size change')
check('rounding tiny changes avoids negative zero', sizeChange([{ value: 5 }, { value: 4.98 }], 'in'), '0 in size change')

const workout = (date: string, weight: number, repsLeft: number | null, reps = 8, exerciseId = 'chest-press'): Rec<'workout'> => ({
  id: date, updatedAt: date, date, routineId: 'starter', name: 'Starter', kind: 'short', startedAt: date, finishedAt: date, warmupDone: true,
  warmupMinutes: 5, items: [], feel: null, sets: [{ id: date, weight, reps, repsLeft, exerciseId, unit: 'lb', at: date }],
})
const a = workout('2026-12-12', 90, 2)
const b = workout('2026-12-14', 95, 3)
const c = workout('2026-12-16', 100, 2)
const d = workout('2026-12-18', 110, 4)
const comparison = (workouts: Rec<'workout'>[]) => strengthComparison(strengthVisits(workouts, 'lb').get('chest-press') ?? [], 'chest-press')
check('compares common reps and an effort range of one across three visits', comparison([b, c, d, a]).map((p) => p.value), [90, 95, 100])
check('two points are too sparse', comparison([a, b]), [])
check('effort cannot drift across the endpoints', comparison([a, b, d]), [])
check('different reps cannot be compared', comparison([a, b, workout(c.date, 100, 2, 10)]), [])
check('missing effort cannot be compared', comparison([a, b, workout(c.date, 100, null)]), [])
check('different exercises cannot be compared', comparison([a, b, workout(c.date, 100, 2, 8, 'leg-press')]), [])
check('more sets during one visit do not count as more points', comparison([a, { ...b, sets: [...b.sets, ...b.sets] }]), [])
const open = { ...workout(today, 100, 2), finishedAt: null }
check('eight weeks with current full and short counts, no open workouts', visitWeeks([a, b, c, d, open], today).slice(-2).map(({ full, short }) => [full, short]), [[0, 1], [0, 3]])
check('open-ended from date includes boundary', history([a, b, c, open], { from: b.date, through: '' }).map((w) => w.id), [c.id, b.id])
check('open-ended through date includes boundary', history([a, b, c, open], { from: '', through: b.date }).map((w) => w.id), [b.id, a.id])
check('reversed bounds are invalid', validRange({ from: c.date, through: b.date }), false)
check('invalid calendar dates cannot be saved', workoutDateIsValid('2026-02-30', today), false)
check('decimal comma accepted for weight', parseSetNumber('12,5', 'weight'), 12.5)
check('empty weight remains unknown', parseSetNumber('', 'weight'), null)
check('does not silently turn invalid fields into zero', [parseSetNumber('3,5', 'reps'), parseSetNumber('', 'reps'), parseSetNumber('6', 'repsLeft')].every((v) => v === undefined))

const meals: Rec<'meal'>[] = [
  { id: 'm1', at: '', updatedAt: '', name: 'Meal', date: b.date, source: 'manual', items: [{ name: 'Food', portion: '1', calories: 0, protein: null, estimated: false }] },
  { id: 'm2', at: '', updatedAt: '', name: 'Meal', date: b.date, source: 'ai', items: [{ name: 'Food', portion: '1', calories: 300, protein: null, estimated: true }] },
  { id: 'm3', at: '', updatedAt: '', name: 'Meal', date: d.date, source: 'manual', items: [{ name: 'Food', portion: '1', calories: null, protein: 22, estimated: false }] },
]
const nutrition = nutritionSeries(meals)
check('only logged days appear and missing values stay missing', nutrition.map(({ calories, protein }) => [calories, protein]), [[300, null], [null, 22]])
check('calorie and protein sample sizes are independent', [average(nutrition.map((n) => n.calories)), average(nutrition.map((n) => n.protein))], [{ count: 1, value: 300 }, { count: 1, value: 22 }])
check('recorded zeros contribute to averages', average([null, 0, 20]).value, 10)
const profile: Profile = { goal: 'habit', goalNote: '', weeklyTarget: 2, likelyDays: [], likelyTime: '10:00', birthday: '2015-06-01', gender: '',
  bodyModel: 'male', heightCm: 180, weightUnit: 'lb', lengthUnit: 'in', safetyFlag: false, completedAt: '2026-11-13T12:00:00Z' }
check('body-fat values are unavailable for minors', bodyFatSeries(readings, profile), [])
const summary = doctorSummary({ workouts: [a, b, c, open], readings, meals, sleep: [], profile }, { from: b.date, through: '' }, today)
check('doctor summary includes only visits in range', summary[0].lines, ['2 finished visits (0 full, 2 short).'])
check('doctor summary uses labels and sample sizes for partial nutrition', summary.find((s) => s.title === 'Nutrition')?.lines.slice(1, 3), [
  '300 kcal per day, estimate (1 day with calorie values).', '22 g protein per day, estimate (1 day with protein values).',
])
check('doctor summary for a minor omits body fat', summary.some((s) => s.title === 'Body fat estimate'), false)

const adult = { ...profile, birthday: '1990-01-01' }
const measurements = [
  reading('2026-12-01', 185, 'lb'),
  reading('2026-12-01', 15, 'in', 'neck'),
  reading('2026-12-15', 35, 'in', 'waist'),
]
const ranged = doctorSummary({ workouts: [], readings: measurements, meals: [], sleep: [], profile: adult },
  { from: '2026-12-15', through: today }, today)
check('a body-fat estimate can carry earlier readings into the selected range',
  ranged.find((section) => section.title === 'Body fat estimate')?.lines[0].includes('1 day with estimates'), true)
const historical = doctorSummary({ workouts: [], readings: measurements, meals: [], sleep: [], profile: { ...adult, birthday: '2010-01-01' } },
  { from: '', through: '' }, '2030-01-01')
check('summary eligibility uses the supplied local day', historical.some((section) => section.title === 'Body fat estimate'))

const partialSleep: Rec<'sleep'> = { id: 'night', date: today, updatedAt: today, hours: 7, quality: undefined! }
const sleepSummary = doctorSummary({ workouts: [], readings: [], meals: [], sleep: [partialSleep], profile: null },
  { from: '', through: '' }, today).find((section) => section.title === 'Sleep')
check('a legacy sleep entry with only hours is still counted in the summary', sleepSummary?.lines, ['7 h average (1 night logged).'])
