// A second made-up person, to see the app as a partner would: three months in, with their own
// routine, the female 3D body, and workouts shared both ways. Every number here is invented.
const local = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d }
const ago = (n) => local(day(n))
const at = (n, h, m = 0) => { const d = day(n); d.setHours(h, m); return d.toISOString() }
const maker = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const DAYS = 91
const along = (n) => 1 - n / DAYS
const PLAN = [['leg-press', 2, 10, 60, 120, 10], ['hip-thrust', 2, 10, 45, 95, 5], ['lat-pulldown', 2, 10, 30, 50, 5], ['chest-press', 1, 10, 20, 35, 5], ['seated-leg-curl', 1, 12, 30, 50, 5]]
const food = (name, portion, calories, protein) => ({ name, portion, calories, protein, estimated: true })
const FOODS = { Breakfast: [[food('Oatmeal with berries', '1 bowl', 240, 7)], [food('Egg and avocado toast', '1 slice', 290, 12)]],
  Lunch: [[food('Chicken salad', '1 bowl', 430, 34)], [food('Lentil soup', '2 cups', 360, 20)]], Dinner: [[food('Shrimp tacos', '3 tacos', 480, 29)], [food('Salmon and rice', '1 plate', 560, 36)]] }

export function trinityRecords() {
  const random = maker(23), wobble = (by) => (random() - 0.5) * 2 * by
  const profile = { goal: 'habit', goalNote: 'More energy', weeklyTarget: 2, likelyDays: [2, 4], likelyTime: '18:00', birthday: '1994-03-15', gender: 'female', bodyModel: 'female',
    heightCm: 165, weightUnit: 'lb', lengthUnit: 'in', safetyFlag: false, completedAt: at(DAYS, 12) }
  const items = PLAN.map(([exerciseId, sets, reps]) => ({ exerciseId, sets, reps }))
  const workouts = [], readings = [], sleep = [], meals = []
  for (let n = DAYS; n >= 1; n--) {
    const weekday = day(n).getDay()
    if (weekday === 2 || weekday === 4) {
      if (n > 40 && n < 47) continue
      const short = random() < 0.15, used = short ? PLAN.slice(0, 2) : PLAN
      workouts.push([`w${n}`, { routineId: 'mine', name: 'Legs and back', date: ago(n), kind: short ? 'short' : 'full', startedAt: at(n, 18), finishedAt: at(n, 18, short ? 20 : 36), warmupDone: true, warmupMinutes: 5,
        items: used.map(([exerciseId, sets, reps]) => ({ exerciseId, sets: short ? 1 : sets, reps })), feel: random() < 0.75 ? 'good' : 'ok',
        sets: used.flatMap(([exerciseId, sets, reps, from, to, step], i) => Array.from({ length: short ? 1 : sets }, (_, s) => ({ id: `s${n}-${i}-${s}`, exerciseId, unit: 'lb',
          weight: Math.round((from + (to - from) * along(n)) / step) * step, reps, repsLeft: 3, at: at(n, 18, 6 + i * 5 + s * 2) }))) }])
    }
    if (n % 4 === 0) readings.push([`weight-${n}`, { site: 'weight', value: Math.round((148 - 5 * along(n) + wobble(0.7)) * 5) / 5, unit: 'lb', date: ago(n) }])
    if (random() < 0.85) { const hours = Math.round((7.3 + wobble(0.9)) * 4) / 4; sleep.push([`sleep-${n}`, { date: ago(n), hours, quality: Math.min(5, Math.max(2, Math.round(hours - 3.4))) }]) }
  }
  const tape = { neck: [12.75, 12.5], chest: [36.5, 36], waist: [30, 28.75], hips: [39.5, 39], arm: [11, 11.25], wrist: [6, 6], thigh: [22.5, 22.5], calf: [14, 14.25] }
  for (let i = 0; i <= 3; i++) for (const [site, [a, b]] of Object.entries(tape)) readings.push([`${site}-${i}`, { site, value: Math.round((a + ((b - a) * i) / 3) * 8) / 8, unit: 'in', date: ago(DAYS - i * 25) }])
  for (let n = 25; n >= 0; n--) for (const [name, hour] of [['Breakfast', 8], ['Lunch', 12], ['Dinner', 19]]) {
    if (n === 0 ? name === 'Dinner' : random() < 0.25) continue
    meals.push([`${name}-${n}`, { name, date: ago(n), at: at(n, hour, 10), source: 'manual', items: FOODS[name][random() < 0.5 ? 0 : 1] }])
  }
  const kinds = { profile: [['profile', profile]], workout: workouts, reading: readings, sleep, meal: meals,
    routine: [['mine', { name: 'Legs and back', warmupMinutes: 5, items, short: { warmupMinutes: 5, items: items.slice(0, 2).map((x) => ({ ...x, sets: 1 })) }, source: 'custom', active: true }]],
    savedMeal: [['sm1', { name: 'Chicken salad', items: FOODS.Lunch[0] }]], supplement: [['m0', { name: 'Magnesium', amount: '200 mg', date: ago(0) }]] }
  return Object.entries(kinds).flatMap(([kind, rows]) => rows.map(([id, data]) => ({ kind, id, data, deleted: false, updated_at: at(1, 22) })))
}

export function trinityBrain() {
  const random = maker(5)
  const plan = [['Drink water', 91, 0.85, 12], ['Evening walk', 91, 0.7, 4], ['Journal', 60, 0.6, 8], ['Skincare', 45, 0.9, 19]]
  let id = 1
  const habit_entries = plan.flatMap(([, since, often, run], i) => Array.from({ length: since + 1 }, (_, k) => since - k)
    .filter((n) => (n === 0 ? i !== 1 : n <= run ? true : n === run + 1 ? false : random() < often)).map((n) => ({ id: id++, habit_id: i + 1, date: ago(n) })))
  const task = (id, title, over = {}) => ({ id, title, created_at: at(2, 9), ...over })
  const chores = ['Grocery run', 'Laundry', 'Call the florist', 'Send thank-you cards', 'Clean out the inbox']
  return {
    habits: plan.map(([name, since], i) => ({ id: i + 1, name, color: 'brand', target_per_week: 7, archived: false, created_at: at(since, 9), sort_order: i })), habit_entries,
    tasks: [task(31, 'Confirm the cake tasting', { priority: 'high', due_date: ago(0), due_time: '23:00:00' }), task(32, 'Order invitations sample', { priority: 'med', due_date: ago(-3), notes: 'Ask for the cream paper' }),
      task(33, 'Water the plants', { due_date: ago(-1), repeat_every: 3, repeat_unit: 'day' }), task(34, 'Pick a book for January')],
    task_completions: Array.from({ length: 40 }, (_, n) => ({ id: n + 1, task_id: null, title: chores[Math.floor(random() * 5)], due_at: null, was_recurring: false, completed_at: at(n + 1, 10 + (n % 8), 15) })),
    push_subscriptions: [], user_settings: [{ reminder_offsets: [60], default_due_time: '09:00:00', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }],
  }
}
