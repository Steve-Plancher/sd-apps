// The same made-up person's tasks and habits. Six months of ticks, with a few quiet weeks.
const local = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d }
const at = (n, h, m = 0) => { const d = day(n); d.setHours(h, m); return d.toISOString() }

export function sampleBrain() {
  let seed = 11
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  // [name, days since it was added, how often it gets done, days in a row right now]
  const plan = [['Read 10 pages', 182, 0.82, 23], ['Walk outside', 182, 0.74, 6], ['Stretch', 140, 0.6, 0], ['Plan tomorrow', 96, 0.68, 11], ['No phone in bed', 60, 0.55, 2]]
  const habits = plan.map(([name, since], i) => ({ id: i + 1, name, color: 'brand', target_per_week: 7, archived: false, created_at: at(since, 9), sort_order: i }))
  const habit_entries = []
  let id = 1
  plan.forEach(([, since, often, run], i) => {
    for (let n = since; n >= 0; n--) {
      const quiet = (n > 60 && n < 68) || (n > 118 && n < 124)
      // Today: the first two are ticked, the rest are still open.
      const on = n === 0 ? i < 2 : n <= run ? true : n === run + 1 ? false : random() < often * (quiet ? 0.25 : 1)
      if (on) habit_entries.push({ id: id++, habit_id: i + 1, date: local(day(n)) })
    }
  })
  const task = (id, title, over = {}) => ({ id, title, created_at: at(3, 9), ...over })
  const tasks = [
    task(21, 'Renew car registration', { priority: 'high', due_date: local(day(1)), notes: 'Form is in the blue folder' }),
    task(22, 'Call the dentist', { priority: 'med', due_date: local(day(0)), due_time: '23:30:00' }),
    task(23, 'Take out recycling', { due_date: local(day(-1)), due_time: '07:00:00', repeat_every: 1, repeat_unit: 'week' }),
    task(24, 'Book flights for spring', { priority: 'low', due_date: local(day(-9)) }),
    task(25, 'Find a birthday present for Sam'),
    task(26, 'Reply to the landlord', { done: true, completed_at: at(0, 0, 5) }),
  ]
  const done = ['Pay the electricity bill', 'Pick up dry cleaning', 'Back up the laptop', 'Email the insurance form', 'Change the air filter', 'Buy stamps', 'Water the plants']
  const task_completions = [{ id: 1, task_id: 26, title: 'Reply to the landlord', due_at: null, was_recurring: false, completed_at: at(0, 0, 5) }]
  for (let n = 1; n <= 130; n++) if (random() < 0.9) {
    const title = n % 7 === 0 ? 'Take out recycling' : done[Math.floor(random() * done.length)]
    task_completions.push({ id: n + 1, task_id: null, title, due_at: null, was_recurring: n % 7 === 0, completed_at: at(n, 8 + Math.floor(random() * 12), Math.floor(random() * 60)) })
  }
  return { tasks, habits, habit_entries, task_completions, push_subscriptions: [],
    user_settings: [{ reminder_offsets: [60, 1440], default_due_time: '09:00:00', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }] }
}
