import { EXERCISE_BY_ID, EXERCISES, exercisesFor } from '@/body/data/exercises'
import media from '@/body/data/media.json'
import { STARTER } from '@/body/data/starter'
import { convertLength, convertWeight, tidy } from '@/body/lib/units'
import { addDays, ageOn, nextMonthStart, weekStart } from '@/body/lib/week'
import { BodyStore } from '@/body/store'
import { MUSCLES, type Muscle } from '@/body/types'
import { check } from './check'

check('Sunday belongs to the week before', weekStart('2026-12-20'), '2026-12-14')
check('Monday starts a week', weekStart('2026-12-21'), '2026-12-21')
check('weeks cross the new year', weekStart('2027-01-02'), '2026-12-28')
check('days cross a clock change', addDays('2026-10-31', 2), '2026-11-02')
check('tape is next due on the 1st, across a year end', [nextMonthStart('2026-12-18'), nextMonthStart('2027-01-31')], ['2027-01-01', '2027-02-01'])
check('age on the birthday itself', ageOn('1991-12-18', '2026-12-18'), 35)
check('age the day before', ageOn('1991-12-19', '2026-12-18'), 34)
check('an impossible date has no age', Number.isNaN(ageOn('2001-02-30', '2026-12-18')))
check('100 kg in lb', tidy(convertWeight(100, 'kg', 'lb')), '220.5')
check('10 in to cm', tidy(convertLength(10, 'in', 'cm')), '25.4')

check('exercise ids are unique', new Set(EXERCISES.map((e) => e.id)).size, EXERCISES.length)
check('every exercise has three steps and media', EXERCISES.filter((e) => e.steps.length !== 3 || !(e.id in media)), [])
check('every muscle has a first choice', (Object.keys(MUSCLES) as Muscle[]).filter((m) => !exercisesFor(m)[0]), [])
check('starter exercises exist', [...STARTER.items, ...STARTER.short.items].every((i) => EXERCISE_BY_ID[i.exerciseId]))

const memory = new Map<string, string>()
let full = false
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new Error('quota')
      memory.set(k, v)
    },
  },
})
const a = new BodyStore('user-a')
a.put('sleep', 's1', { date: '2026-12-18', hours: 7, quality: 4 })
check('a new session reads what was saved', new BodyStore('user-a').all('sleep').map((s) => s.hours), [7])
check('another account sees nothing', new BodyStore('user-b').all('sleep'), [])
a.remove('sleep', 's1')
check('a deleted record disappears', [a.all('sleep'), new BodyStore('user-a').all('sleep')], [[], []])
full = true
a.put('sleep', 's2', { date: '2026-12-18', hours: 6, quality: 3 })
check('a full device says so', a.error !== null)
full = false
memory.set('sdbt:user-c:sleep', '{broken')
const c = new BodyStore('user-c')
check('damaged data is kept, not overwritten', [c.error !== null, [...memory.keys()].some((k) => k.includes('damaged'))], [true, true])
check('failed writes stay out of the live records and backup',
  [a.all('sleep'), a.backup().records.sleep.some((row) => row.id === 's2')], [[], false])
memory.set('sdbt:user-legacy:sleep', 'null')
const legacy = new BodyStore('user-legacy')
check('a saved null table opens without breaking the screen', (() => {
  try { return legacy.all('sleep') } catch { return 'could not read' }
})(), [])

const firstTab = new BodyStore('same-user')
const secondTab = new BodyStore('same-user')
firstTab.put('sleep', 'night', { date: '2026-12-18', hours: 7, quality: 4 })
secondTab.remove('sleep', 'night')
check('delete uses the latest local copy, even before the storage event', new BodyStore('same-user').all('sleep'), [])
