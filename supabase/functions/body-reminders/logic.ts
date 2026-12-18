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
  const format = (zone: string) => new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  })
  let formatter: Intl.DateTimeFormat
  try { formatter = format(timeZone) } catch (error) {
    if (!(error instanceof RangeError)) throw error
    formatter = format('UTC')
  }
  const parts = Object.fromEntries(formatter.formatToParts(now).map((p) => [p.type, p.value]))
  const date = `${parts.year}-${parts.month}-${parts.day}`
  return { date, day: new Date(`${date}T12:00:00Z`).getUTCDay(), minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}
function shiftDay(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()].map((part) => String(part).padStart(2, '0')).join('-')
}

function mondayOf(date: string, day: number) {
  return shiftDay(date, -((day + 6) % 7))
}

function setupMonth(completedAt: string, zone: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(completedAt ?? '')) return completedAt.slice(0, 7)
  const date = new Date(completedAt)
  return Number.isFinite(date.getTime()) ? local(date, zone).date.slice(0, 7) : null
}

export function reminderReadSince(now: Date, zone: string) {
  const { date, day } = local(now, zone)
  return [mondayOf(date, day), `${date.slice(0, 7)}-01`].sort()[0]
}

export function dueReminders(p: Person, now: Date): Reminder[] {
  if (!p.profile) return []
  const { date, day, minutes } = local(now, p.settings.timezone)
  const at = (time: number) => minutes >= time && minutes < time + WINDOW
  const out: Reminder[] = []

  const monday = mondayOf(date, day)
  const { likelyDays, likelyTime, weeklyTarget, completedAt } = p.profile
  const gymDay = (plannedDate: string, weekday: number, start: string) => {
    if (!Array.isArray(likelyDays) || !likelyDays.includes(weekday)) return false
    const visits = p.workouts.filter((w) => w.finishedAt && w.date >= start && w.date <= date)
    return visits.length < weeklyTarget && !visits.some((w) => w.date === plannedDate)
  }
  const [h, m] = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(likelyTime ?? '') ? likelyTime.split(':').map(Number) : [NaN, NaN]
  const gymTime = h * 60 + m
  const morning = Math.min(8 * 60, gymTime - 120)
  if (p.settings.morning && morning >= 5 * 60 && at(morning) && gymDay(date, day, monday)) {
    out.push({ key: `morning:${date}`, title: 'Gym day', body: 'Your workout is ready. The short version counts too.', url: '/#/body/training' })
  }
  if (p.settings.before && Number.isFinite(gymTime)) {
    const minute = gymTime - 60
    // For appointments just after midnight the reminder can straddle two dates.
    const plannedTomorrow = minute < 0 && minutes >= 1440 + minute
    const targetDate = plannedTomorrow ? shiftDay(date, 1) : date
    const targetDay = (day + Number(plannedTomorrow)) % 7
    if (at(plannedTomorrow ? 1440 + minute : minute) && gymDay(targetDate, targetDay, mondayOf(targetDate, targetDay))) {
      out.push({ key: `before:${targetDate}`, title: 'Gym in an hour', body: 'Your workout is ready.', url: '/#/body/training' })
    }
  }
  if (p.settings.review && day === 0 && at(18 * 60)) {
    out.push({ key: `review:${monday}`, title: 'Your week is ready to look at', body: 'It takes about a minute.', url: '/#/body/progress' })
  }
  // At 7:30, before breakfast and clear of the gym reminder. On the 1st, then every three days until every site has a reading this month.
  const month = date.slice(0, 7)
  const measured = new Set(p.readings.filter((r) => r.date?.startsWith(month) && r.date <= date).map((r) => r.site))
  const started = setupMonth(completedAt, p.settings.timezone)
  if (p.settings.tape && started && month > started && (Number(date.slice(8)) - 1) % 3 === 0 && at(7 * 60 + 30) && SITES.some((s) => !measured.has(s))) {
    out.push({ key: `tape:${date}`, title: 'Tape measurements are due', body: 'Do it before you eat for the most accurate numbers.', url: '/#/body/body' })
  }
  return out
}
