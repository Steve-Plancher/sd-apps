import { dueReminders, type Person } from '../../supabase/functions/body-reminders/logic'
import { deliverPush, pushEndpoint } from '../../supabase/functions/_shared/push'
import { testPushDevices } from '../../supabase/functions/send-reminders/test-push'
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

check('an invalid legacy zone uses UTC', keys(person({
  settings: { ...person().settings, timezone: 'Unknown/Zone' },
}), '2026-12-21T08:00:00Z'), ['morning:2026-12-21'])

for (const host of ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'push.services.mozilla.com',
  'web.push.apple.com', 'notify.windows.com', 'wns2-east.notify.windows.com', 'eu.push.services.mozilla.com']) {
  check('sender recognizes a supported HTTPS authority', pushEndpoint(`https://${host}:443/device`)?.hostname, host)
}
for (const endpoint of ['http://fcm.googleapis.com/device', 'https://unknown.test/device', 'https://fcm.googleapis.com.unknown.test/device',
  'https://example-fcm.googleapis.com/device', 'https://' + 'member' + '@fcm.googleapis.com/device', 'https://fcm.googleapis.com:444/device']) {
  check('sender skips a stored endpoint outside the allowed authorities', pushEndpoint(endpoint), null)
}
const devices = [1, 2, 3, 4, 5, 6].map((id) => ({ id, user_agent: id === 6 ? 'current' : 'other' }))
check('one test push targets at most five devices and favors the requesting browser',
  testPushDevices(devices, 'current').map(({ id }) => id), [6, 1, 2, 3, 4])

const timeout = AbortSignal.timeout
let timeoutMs: number | undefined
try {
  AbortSignal.timeout = (ms: number) => { timeoutMs = ms; return timeout(ms) }
  const endpoint = pushEndpoint('https://web.push.apple.com/device')!
  const status = await deliverPush(endpoint, {
    method: 'POST', headers: { TTL: 900 }, body: new Uint8Array([1, 2]),
  }, async (url, init) => {
    check('the push transport posts only to the parsed URL with redirects disabled', [
      String(url), init?.redirect, init?.method, new Headers(init?.headers).get('ttl'),
      init?.body instanceof Uint8Array ? Array.from(init.body) : null, init?.signal?.aborted, timeoutMs,
    ], [endpoint.href, 'error', 'POST', '900', [1, 2], false, 10_000])
    return new Response(null, { status: 410 })
  })
  check('the sender preserves expired-subscription status for cleanup', status, 410)
} finally {
  AbortSignal.timeout = timeout
}
