import { dueReminders, type Person } from '../../supabase/functions/body-reminders/logic'
import { check } from './check'

const person = (over: Partial<Person> = {}): Person => ({
  settings: { timezone: 'America/Toronto', morning: true, before: true, review: true, tape: true },
  profile: { weeklyTarget: 3, likelyDays: [1, 3, 6], likelyTime: '18:00', completedAt: '2026-12-10T15:00:00Z' },
  workouts: [], readings: [], ...over,
})
const keys = (p: Person, at: string) => dueReminders(p, new Date(at)).map((r) => r.key)
const done = (date: string) => ({ date, finishedAt: `${date}T20:00:00Z` })

check('Monday 8:00 local: gym day', keys(person(), '2026-12-21T13:00:00Z'), ['morning:2026-12-21'])
check('an hour before', keys(person(), '2026-12-21T22:05:00Z'), ['before:2026-12-21'])
check('20 minutes late: dropped', keys(person(), '2026-12-21T13:20:00Z'), [])
check('Tuesday: nothing', keys(person(), '2026-12-22T13:00:00Z'), [])
check('already went today: nothing', keys(person({ workouts: [done('2026-12-21')] }), '2026-12-21T22:05:00Z'), [])
check('goal already met: nothing', keys(person({ workouts: [done('2026-12-21'), done('2026-12-22'), done('2026-12-23')] }), '2026-12-26T13:00:00Z'), [])
check('Sunday 6 pm: review', keys(person(), '2026-12-20T23:00:00Z'), ['review:2026-12-14'])
check('tape at 7:30 on the 1st', keys(person(), '2027-01-01T12:30:00Z'), ['tape:2027-01-01'])
check('and again on the 4th', keys(person(), '2027-01-04T12:30:00Z'), ['tape:2027-01-04'])
const all = ['neck', 'chest', 'waist', 'hips', 'arm', 'wrist', 'thigh', 'calf'].map((site) => ({ site, date: '2027-01-02' }))
check('not once everything is measured', keys(person({ readings: all }), '2027-01-04T12:30:00Z'), [])
check('not in the month of setup', keys(person(), '2026-12-13T15:00:00Z'), [])
check('setup not finished: nothing', keys(person({ profile: null }), '2026-12-21T13:00:00Z'), [])
check('morning gym at 7: no 5 am alarm twice', keys(person({ profile: { ...person().profile!, likelyTime: '06:00' } }), '2026-12-21T09:00:00Z'), [])
check('future tape readings do not clear today’s reminder',
  keys(person({ readings: all }), '2027-01-01T12:30:00Z'), ['tape:2027-01-01'])
check('a date-only setup record stays in its recorded local month',
  keys(person({ profile: { ...person().profile!, completedAt: '2027-01-01' } }), '2027-01-04T15:00:00Z'), [])
check('a missing setup date does not stop gym reminders for a partial profile', (() => {
  try { return keys(person({ profile: { ...person().profile!, completedAt: undefined! } }), '2026-12-21T13:00:00Z') } catch { return 'threw' }
})(), ['morning:2026-12-21'])
const earlyMonday = person({ profile: { ...person().profile!, likelyTime: '00:05' } })
check('just after midnight gym times remind on the previous local day',
  keys(earlyMonday, '2026-12-21T04:05:00Z'), ['before:2026-12-21'])
