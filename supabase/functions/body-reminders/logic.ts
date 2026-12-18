// What to remind one person about right now. Pure, so it's tested in scripts/body/check-reminders.ts.

export type Settings = { timezone: string; morning: boolean; before: boolean; review: boolean; tape: boolean }
export type Person = {
  settings: Settings
  profile: { weeklyTarget: number; likelyDays: number[]; likelyTime: string; completedAt: string } | null
  workouts: { date: string; finishedAt: string | null }[]
  readings: { site: string; date: string }[]
}
/** `key` is logged once sent, so each reminder goes out once. */
export type Reminder = { key: string; title: string; body: string; url: string }

const SITES = ['neck', 'chest', 'waist', 'hips', 'arm', 'wrist', 'thigh', 'calf']
/** A reminder this late is dropped instead of arriving stale. */
const WINDOW = 15

function local(now: Date, timeZone: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((p) => [p.type, p.value]))
  const date = `${parts.year}-${parts.month}-${parts.day}`
  return { date, day: new Date(`${date}T12:00:00Z`).getUTCDay(), minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}
function mondayOf(date: string) {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

export function dueReminders(p: Person, now: Date): Reminder[] {
  if (!p.profile) return []
  const { date, day, minutes } = local(now, p.settings.timezone)
  const at = (time: number) => minutes >= time && minutes < time + WINDOW
  const out: Reminder[] = []

  const monday = mondayOf(date)
  const visits = p.workouts.filter((w) => w.finishedAt && w.date >= monday && w.date <= date)
  const gymDay = p.profile.likelyDays.includes(day) && visits.length < p.profile.weeklyTarget && !visits.some((w) => w.date === date)
  const [h, m] = p.profile.likelyTime.split(':').map(Number)
  const gymTime = h * 60 + m
  const morning = Math.min(8 * 60, gymTime - 120)
  if (gymDay && p.settings.morning && morning >= 5 * 60 && at(morning)) {
    out.push({ key: `morning:${date}`, title: 'Gym day', body: 'Your workout is ready. The short version counts too.', url: '/#/body/training' })
  }
  if (gymDay && p.settings.before && at(Math.max(0, gymTime - 60))) {
    out.push({ key: `before:${date}`, title: 'Gym in an hour', body: 'Same workout as last time. Nothing to decide.', url: '/#/body/training' })
  }
  if (p.settings.review && day === 0 && at(18 * 60)) {
    out.push({ key: `review:${monday}`, title: 'Your week is ready to look at', body: 'It takes about a minute.', url: '/#/body/progress' })
  }
  // At 7:30, before breakfast and clear of the gym reminder. On the 1st, then every three days until every site has a reading this month.
  const month = date.slice(0, 7)
  const measured = new Set(p.readings.filter((r) => r.date.startsWith(month)).map((r) => r.site))
  const setupMonth = local(new Date(p.profile.completedAt), p.settings.timezone).date.slice(0, 7)
  if (p.settings.tape && month > setupMonth && (Number(date.slice(8)) - 1) % 3 === 0 && at(7 * 60 + 30) && SITES.some((s) => !measured.has(s))) {
    out.push({ key: `tape:${date}`, title: 'Tape measurements are due', body: 'Do it before you eat for the most accurate numbers.', url: '/#/body/body' })
  }
  return out
}
