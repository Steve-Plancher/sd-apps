import { estimateBody } from '@/body/lib/body-fat'
import { isAssisted, newestVisit } from '@/body/lib/coach'
import { parseTrainingNumber, visitCounts } from '@/body/lib/training'
import { convertLength, convertWeight, tidy } from '@/body/lib/units'
import { addDays, ageOn, dayKey, weekStart } from '@/body/lib/week'
import { TAPE_SITES, type LengthUnit, type Profile, type Rec, type TapeSite, type WeightUnit } from '@/body/types'
import { fromKey, type DayKey } from '@/lib/dates'

export { visitCounts }

export const TAPE_LABELS: Record<TapeSite, string> = {
  neck: 'Neck', chest: 'Chest', waist: 'Waist', hips: 'Hips', arm: 'Upper arm', wrist: 'Wrist', thigh: 'Thigh', calf: 'Calf',
}

export type DateRange = { from: DayKey; through: DayKey }
export const inRange = (date: DayKey, { from, through }: DateRange) => (!from || date >= from) && (!through || date <= through)
export const validRange = ({ from, through }: DateRange) => !from || !through || from <= through

export function formatDay(date: DayKey, year = true) {
  return fromKey(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: year ? 'numeric' : undefined })
}

export function history(workouts: Rec<'workout'>[], range: DateRange) {
  return workouts.filter((w) => w.finishedAt && inRange(w.date, range)).sort(newestVisit)
}

export function visitWeeks(workouts: Rec<'workout'>[], today: DayKey) {
  const current = weekStart(today)
  const weeks = Array.from({ length: 8 }, (_, i) => ({ date: addDays(current, (i - 7) * 7), full: 0, short: 0 }))
  const byDate = new Map(weeks.map((week) => [week.date, week]))
  for (const workout of workouts) {
    if (!workout.finishedAt || workout.date < weeks[0].date || workout.date > today) continue
    const week = byDate.get(weekStart(workout.date))
    if (week) week[workout.kind === 'short' ? 'short' : 'full']++
  }
  return weeks
}

export function latestPerDay<T extends { date: DayKey; updatedAt: string }>(entries: T[]) {
  const byDay = new Map<DayKey, T>()
  for (const entry of entries) {
    const previous = byDay.get(entry.date)
    if (!previous || previous.updatedAt <= entry.updatedAt) byDay.set(entry.date, entry)
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function weightSeries(readings: Rec<'reading'>[], unit: WeightUnit) {
  const points = latestPerDay(readings.filter((r) => r.site === 'weight' && (r.unit === 'lb' || r.unit === 'kg')))
    .map((r) => ({ date: r.date, value: convertWeight(r.value, r.unit as WeightUnit, unit) }))
  let start = 0
  let total = 0
  return points.map((point, i) => {
    const cutoff = addDays(point.date, -6)
    total += point.value
    while (points[start].date < cutoff) total -= points[start++].value
    return { ...point, average: total / (i - start + 1) }
  })
}

export function tapeSeries(readings: Rec<'reading'>[], site: TapeSite, unit: LengthUnit) {
  return latestPerDay(readings.filter((r) => r.site === site && (r.unit === 'in' || r.unit === 'cm')))
    .map((r) => ({ date: r.date, value: convertLength(r.value, r.unit as LengthUnit, unit) }))
}

export const fatRange = (low: number, high: number) => `${tidy(low)}–${tidy(high)}% estimate`

export function bodyFatSeries(readings: Rec<'reading'>[], profile: Profile | null, today = dayKey()) {
  if (!profile || !(ageOn(profile.birthday, today) >= 18)) return []
  const sites = profile.bodyModel === 'female' ? ['weight', 'waist', 'neck', 'hips'] : ['weight', 'waist', 'neck']
  const ordered = readings.filter((r) => sites.includes(r.site)).sort((a, b) =>
    a.date.localeCompare(b.date) || a.updatedAt.localeCompare(b.updatedAt))
  const latest = new Map<string, Rec<'reading'>>()
  return ordered.flatMap((reading, i) => {
    latest.set(reading.site, reading)
    if (ordered[i + 1]?.date === reading.date) return []
    const estimate = estimateBody([...latest.values()], profile)
    return estimate ? [{ date: estimate.asOf, low: estimate.low, high: estimate.high }] : []
  })
}

type StrengthPoint = { date: DayKey; value: number; reps: number; repsLeft: number }

export function strengthVisits(workouts: Rec<'workout'>[], unit: WeightUnit) {
  const byExercise = new Map<string, StrengthPoint[][]>()
  for (const workout of workouts.filter((w) => w.finishedAt).sort((a, b) => newestVisit(b, a))) {
    const byVisit = new Map<string, StrengthPoint[]>()
    for (const set of workout.sets ?? []) {
      const points = byVisit.get(set.exerciseId) ?? []
      byVisit.set(set.exerciseId, points)
      if (set.weight == null || set.repsLeft == null) continue
      points.push({ date: workout.date, value: convertWeight(set.weight, set.unit, unit), reps: set.reps, repsLeft: set.repsLeft })
    }
    for (const [exerciseId, points] of byVisit) {
      const visits = byExercise.get(exerciseId) ?? []
      visits.push(points)
      byExercise.set(exerciseId, visits)
    }
  }
  return byExercise
}

export function strengthComparison(visits: StrengthPoint[][], exerciseId: string) {
  const series = new Map<string, StrengthPoint[]>()
  const direction = isAssisted(exerciseId) ? -1 : 1
  for (const visit of visits) {
    const best = new Map<string, StrengthPoint>()
    for (const point of visit) {
      for (const lower of [point.repsLeft - 1, point.repsLeft]) {
        const key = `${point.reps}/${lower}`
        const previous = best.get(key)
        if (!previous || direction * point.value > direction * previous.value) best.set(key, point)
      }
    }
    for (const [key, point] of best) {
      const points = series.get(key) ?? []
      points.push(point)
      series.set(key, points)
    }
  }
  return [...series.values()].filter((points) => points.length >= 3).sort((a, b) =>
    b.at(-1)!.date.localeCompare(a.at(-1)!.date) || b.length - a.length)[0] ?? []
}

export const strengthLabel = (point: StrengthPoint, unit: WeightUnit, assisted: boolean) =>
  `${tidy(point.value)} ${unit}${assisted ? ' assistance' : ''} × ${point.reps}`

export function nutritionSeries(meals: Rec<'meal'>[]) {
  const byDay = new Map<DayKey, { date: DayKey; calories: number | null; protein: number | null; incomplete: boolean }>()
  for (const meal of meals) {
    const day = byDay.get(meal.date) ?? { date: meal.date, calories: null, protein: null, incomplete: false }
    for (const item of meal.items ?? []) {
      if (item.calories != null) day.calories = (day.calories ?? 0) + item.calories
      if (item.protein != null) day.protein = (day.protein ?? 0) + item.protein
      if (item.calories == null || item.protein == null) day.incomplete = true
    }
    byDay.set(meal.date, day)
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function average(values: (number | null)[]) {
  const known = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  return { count: known.length, value: known.length ? known.reduce((total, value) => total + value, 0) / known.length : null }
}

export const sampleCount = (count: number, singular: string, plural = `${singular}s`) => `${count} ${count === 1 ? singular : plural}`

export function sizeChange(points: { value: number }[], unit: LengthUnit) {
  if (points.length < 2) return null
  const amount = points.at(-1)!.value - points[0].value
  const display = tidy(Math.abs(amount))
  return `${display === '0' ? '' : amount > 0 ? '+' : '−'}${display} ${unit} size change`
}

export function parseSetNumber(input: string, kind: 'weight' | 'reps' | 'repsLeft'): number | null | undefined {
  const text = input.trim()
  if (!text) return kind === 'reps' ? undefined : null
  const value = parseTrainingNumber(text)
  if (value === null || (kind !== 'weight' && (!/^\d+$/.test(text) || !Number.isSafeInteger(value))) ||
    (kind === 'repsLeft' && value > 5)) return undefined
  return value
}

export type ProgressRecords = {
  workouts: Rec<'workout'>[]; readings: Rec<'reading'>[]; meals: Rec<'meal'>[]; sleep: Rec<'sleep'>[]; profile: Profile | null
}

export function progressData({ workouts, readings, meals, sleep, profile }: ProgressRecords, range: DateRange, today = dayKey()) {
  const selectedReadings = readings.filter((r) => inRange(r.date, range))
  const weightUnit = profile?.weightUnit ?? 'lb'
  const lengthUnit = profile?.lengthUnit ?? 'in'
  return {
    visits: history(workouts, range),
    weight: weightSeries(selectedReadings, weightUnit),
    tape: TAPE_SITES.map((site) => ({ site, points: tapeSeries(selectedReadings, site, lengthUnit) })),
    fat: bodyFatSeries(readings.filter((r) => !range.through || r.date <= range.through), profile, today)
      .filter((point) => inRange(point.date, range)),
    nutrition: nutritionSeries(meals.filter((m) => inRange(m.date, range))),
    sleep: latestPerDay(sleep.filter((s) => inRange(s.date, range))),
    weightUnit, lengthUnit,
  }
}

export function doctorSummary(records: ProgressRecords, range: DateRange, today: DayKey) {
  const data = progressData(records, { ...range, through: range.through || today }, today)
  const counts = visitCounts(data.visits)
  const nutrition = data.nutrition
  const calories = average(nutrition.map((item) => item.calories))
  const protein = average(nutrition.map((item) => item.protein))
  const sleepHours = average(data.sleep.map((item) => item.hours))
  const sleepQuality = average(data.sleep.map((item) => item.quality))
  const recentFat = data.fat.at(-1)
  const readings = (points: { date: DayKey; value: number }[], unit: string) => {
    const show = (point: { date: DayKey; value: number }) => `${tidy(point.value)} ${unit} on ${formatDay(point.date)}`
    if (!points.length) return '0 days with readings'
    return `${points.length === 1 ? show(points[0]) : `${show(points[0])} to ${show(points.at(-1)!)}`} (${sampleCount(points.length, 'day')} with readings)`
  }
  const nutrient = (stats: ReturnType<typeof average>, label: string, unit: string) => stats.value == null
    ? `0 days with ${label} values`
    : `${tidy(stats.value)} ${unit} per day, estimate (${sampleCount(stats.count, 'day')} with ${label} values)`
  return [
    { title: 'Workouts', lines: [`${sampleCount(data.visits.length, 'finished visit')} (${counts.full} full, ${counts.short} short).`] },
    { title: 'Weight', lines: [`${readings(data.weight, data.weightUnit)}.`] },
    { title: 'Tape measurements', lines: data.tape.some(({ points }) => points.length)
      ? data.tape.filter(({ points }) => points.length).map(({ site, points }) => `${TAPE_LABELS[site]} — ${readings(points, data.lengthUnit)}.`)
      : ['0 days with readings.'] },
    ...(records.profile && ageOn(records.profile.birthday, today) >= 18 ? [{ title: 'Body fat estimate', lines: [recentFat
      ? `${tidy(recentFat.low)}–${tidy(recentFat.high)}% on ${formatDay(recentFat.date)} (${sampleCount(data.fat.length, 'day')} with estimates).`
      : '0 days with estimates.'] }] : []),
    { title: 'Nutrition', lines: [
      `${sampleCount(nutrition.length, 'day')} with meals logged. Totals use the values available on those days.`,
      `${nutrient(calories, 'calorie', 'kcal')}.`, `${nutrient(protein, 'protein', 'g protein')}.`,
      ...(nutrition.some((day) => day.incomplete) ? ['Some foods had missing values.'] : []),
    ] },
    { title: 'Sleep', lines: !data.sleep.length ? ['0 days with sleep logged.'] : [
      ...(sleepHours.value == null ? [] : [`${tidy(sleepHours.value)} h average (${sampleCount(sleepHours.count, 'night')} logged).`]),
      ...(sleepQuality.value == null ? [] : [`${tidy(sleepQuality.value)}/5 average quality (${sampleCount(sleepQuality.count, 'night')} rated).`]),
      ...(sleepHours.value == null && sleepQuality.value == null ? [`${sampleCount(data.sleep.length, 'night')} logged. Hours and quality are missing.`] : []),
    ] },
  ]
}

export function reviewDateLabel(monday: DayKey) {
  const sunday = addDays(monday, 6)
  return `${formatDay(monday, monday.slice(0, 4) !== sunday.slice(0, 4))} – ${formatDay(sunday)}`
}

export function workoutDateIsValid(date: DayKey, today: DayKey) {
  const parsed = fromKey(date)
  return Number.isFinite(parsed.getTime()) && dayKey(parsed) === date && date <= today
}
