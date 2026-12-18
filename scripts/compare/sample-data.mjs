// One made-up person, the same for both versions: about six months in and doing well.
// Nothing here is from a real person. Days count back from today, and the "random" wobble
// is the same every time, so two runs on the same day give the same data.
const local = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d }
const ago = (n) => local(day(n))
const at = (n, h, m = 0) => { const d = day(n); d.setHours(h, m); return d.toISOString() }

let seed = 7
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const wobble = (by) => (random() - 0.5) * 2 * by

const DAYS = 182
/** How far through the six months a day is, 0 to 1. */
const along = (n) => 1 - n / DAYS
const PLAN = [
  { exerciseId: 'leg-press', sets: 2, reps: 8, from: 90, to: 200, step: 10 },
  { exerciseId: 'chest-press', sets: 2, reps: 8, from: 40, to: 85, step: 5 },
  { exerciseId: 'cable-row', sets: 2, reps: 8, from: 50, to: 100, step: 5 },
  { exerciseId: 'shoulder-press', sets: 1, reps: 10, from: 25, to: 50, step: 5 },
  { exerciseId: 'seated-leg-curl', sets: 1, reps: 10, from: 45, to: 90, step: 5 },
]
const STARTED_WITH = ['leg-press', 'chest-press', 'cable-row', 'seated-leg-curl']
const items = (plan, sets) => plan.map((x) => ({ exerciseId: x.exerciseId, sets: sets ?? x.sets, reps: x.reps }))
const food = (name, portion, calories, protein, estimated = true) => ({ name, portion, calories, protein, estimated })
const FOODS = {
  Breakfast: [[food('Greek yogurt', '1 cup', 190, 23), food('Blueberries', '1/2 cup', 42, 0.5)], [food('Scrambled eggs', '3 eggs', 270, 19), food('Toast', '1 slice', 90, 4)],
    [food('Oatmeal', '1 cup', 165, 6), food('Banana', '1 medium', 105, 1)]],
  Lunch: [[food('Chicken rice bowl', '1 bowl', 620, 42)], [food('Turkey sandwich', '1 sandwich', 480, 31), food('Apple', '1 medium', 95, 0.5)], [food('Burrito bowl', '1 bowl', 710, 38)]],
  Dinner: [[food('Salmon', '6 oz', 350, 38), food('Potatoes', '1 cup', 180, 4)], [food('Beef stir fry', '2 cups', 560, 37)], [food('Spaghetti and meat sauce', '2 cups', 640, 32)]],
}

export function sampleRecords() {
  seed = 7
  const profile = { goal: 'strength', goalNote: 'Feel strong and keep showing up', weeklyTarget: 3, likelyDays: [1, 3, 6], likelyTime: '17:30', birthday: '1992-04-12',
    gender: 'male', bodyModel: 'male', heightCm: 180, weightUnit: 'lb', lengthUnit: 'in', safetyFlag: false, completedAt: at(DAYS, 12) }

  // Mondays, Wednesdays and Saturdays, less a holiday week, a sick week and a few single days.
  const workouts = []
  const todayNumber = (day(0).getDay() + 6) % 7
  for (let n = DAYS; n >= 1; n--) {
    const weekday = (day(n).getDay() + 6) % 7
    const week = Math.floor((n - todayNumber + 6) / 7)
    if (![0, 2, 5].includes(weekday) || week === 18 || week === 9 || (week > 0 && [23, 14, 12, 5].includes(week) && weekday === 5)) continue
    const starter = along(n) < 0.3
    const plan = starter ? PLAN.filter((x) => STARTED_WITH.includes(x.exerciseId)) : PLAN
    const short = random() < 0.12
    const used = short ? plan.slice(0, 2) : plan
    const minutes = short ? 18 : 34 + Math.round(random() * 14)
    const sets = used.flatMap((x, i) => Array.from({ length: starter || short ? 1 : x.sets }, (_, s) => ({
      id: `s${n}-${i}-${s}`, exerciseId: x.exerciseId, unit: 'lb',
      weight: Math.round((x.from + (x.to - x.from) * Math.min(1, along(n) * 1.04)) / x.step) * x.step,
      reps: x.reps, repsLeft: random() < 0.75 ? 3 : 2, at: at(n, 17, 38 + i * 6 + s * 3) })))
    workouts.push([`w${n}`, { routineId: starter ? 'starter' : 'six-months', name: starter ? 'Starter workout' : 'Strong and steady', date: ago(n), kind: short ? 'short' : 'full',
      startedAt: at(n, 17, 30), finishedAt: at(n, 17, 30 + minutes), warmupDone: true, warmupMinutes: 5, items: items(used, starter || short ? 1 : undefined), sets,
      feel: random() < 0.7 ? 'good' : random() < 0.8 ? 'ok' : 'rough' }])
  }

  const readings = []
  const read = (site, value, unit, n) => readings.push([`${site}-${n}`, { site, value, unit, date: ago(n) }])
  for (let n = DAYS; n >= 1; n -= 3) read('weight', Math.round((214 - 19 * along(n) ** 0.85 + wobble(0.9)) * 5) / 5, 'lb', n)
  // First and latest, in inches.
  const tape = { neck: [16.5, 15.9], chest: [42, 43], waist: [42, 36.5], hips: [43.5, 41], arm: [13, 14.4], wrist: [7, 7], thigh: [23.5, 24.5], calf: [15, 15.6] }
  for (let i = 0; i <= 6; i++) {
    const n = DAYS - Math.round((i * (DAYS - 17)) / 6)
    for (const [site, [from, to]] of Object.entries(tape)) read(site, Math.round((from + ((to - from) * i) / 6 + (i && i < 6 ? wobble(0.1) : 0)) * 8) / 8, 'in', n)
  }

  const sleep = []
  for (let n = DAYS; n >= 1; n--) {
    if (random() < 0.2) continue
    const hours = Math.min(9, Math.max(5, Math.round((6.5 + 0.8 * along(n) + wobble(1)) * 4) / 4))
    sleep.push([`sleep-${n}`, { date: ago(n), hours, quality: Math.min(5, Math.max(1, Math.round((hours - 5) * 1.1 + 1.2 + wobble(0.6)))) }])
  }

  const meals = []
  for (let n = 40; n >= 0; n--) {
    for (const [name, hour] of [['Breakfast', 8], ['Lunch', 12], ['Dinner', 19]]) {
      if (n === 0 ? name === 'Dinner' : random() < 0.2) continue
      meals.push([`${name}-${n}`, { name, date: ago(n), at: at(n, hour, 20), source: 'manual', items: FOODS[name][Math.floor(random() * 3)] }])
    }
  }

  const monday = (weeks) => ago(todayNumber + 7 * weeks)
  const reviews = [[monday(1), { weekStart: monday(1), reason: null, note: '', reasonDone: false, suggestions: [
    { exerciseId: 'leg-press', action: 'increase', from: 200, to: 210, unit: 'lb', decision: 'accepted', decidedAt: at(1, 21),
      why: 'You hit the planned reps with at least three left on your last two visits.' }] }]]

  const plan = items(PLAN)
  const kinds = {
    profile: [['profile', profile]], workout: workouts, reading: readings, sleep, meal: meals, review: reviews,
    routine: [['six-months', { name: 'Strong and steady', warmupMinutes: 5, items: plan, short: { warmupMinutes: 5, items: items(PLAN.slice(0, 2), 1) }, source: 'custom', active: true }]],
    savedMeal: [['sm1', { name: 'Chicken rice bowl', items: FOODS.Lunch[0] }], ['sm2', { name: 'Yogurt and berries', items: FOODS.Breakfast[0] }]],
    supplement: [['v0', { name: 'Vitamin D', amount: '1000 IU', date: ago(0) }], ['c0', { name: 'Creatine', amount: '5 g', date: ago(0) }]],
  }
  return Object.entries(kinds).flatMap(([kind, rows]) => rows.map(([id, data]) => ({ kind, id, data, deleted: false, updated_at: at(1, 22) })))
}
