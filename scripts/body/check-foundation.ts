import { EXERCISE_BY_ID, EXERCISES, exercisesFor } from '@/body/data/exercises'
import media from '@/body/data/media.json'
import { STARTER } from '@/body/data/starter'
import { convertLength, convertWeight, tidy } from '@/body/lib/units'
import { addDays, ageOn, nextMonthStart, weekStart } from '@/body/lib/week'
import { BodyStore } from '@/body/store'
import { MUSCLES, type Muscle } from '@/body/types'
import { check } from './check'
import { memory } from './fake-device'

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

const a = await BodyStore.open('user-a')
await a.put('sleep', 's1', { date: '2026-12-18', hours: 7, quality: 4 })
check('a new session reads what was saved', (await BodyStore.open('user-a')).all('sleep').map((s) => s.hours), [7])
check('another account sees nothing', (await BodyStore.open('user-b')).all('sleep'), [])
await a.remove('sleep', 's1')
check('a deleted record disappears', [a.all('sleep'), (await BodyStore.open('user-a')).all('sleep')], [[], []])
const full = () => { throw new Error('quota') }
a.db.records.hook('creating', full)
check('a full device refuses the save', await a.put('sleep', 's2', { date: '2026-12-18', hours: 6, quality: 3 }), false)
check('a full device says so', a.error !== null)
a.db.records.hook('creating').unsubscribe(full)
memory.set('sdbt:user-c:sleep', '{broken')
const c = await BodyStore.open('user-c')
check('damaged data is kept, not overwritten', [c.error !== null, memory.get('sdbt:user-c:sleep')], [true, '{broken'])
check('failed writes stay out of the live records and backup',
  [a.all('sleep'), (await a.backup()).records.sleep.some((row) => row.id === 's2')], [[], false])
memory.set('sdbt:user-legacy:sleep', 'null')
const legacy = await BodyStore.open('user-legacy')
check('a saved null table opens without breaking the screen', (() => {
  try { return legacy.all('sleep') } catch { return 'could not read' }
})(), [])

const firstTab = await BodyStore.open('same-user')
const secondTab = await BodyStore.open('same-user')
await firstTab.put('sleep', 'night', { date: '2026-12-18', hours: 7, quality: 4 })
await secondTab.remove('sleep', 'night')
check('delete uses the latest copy, even before the other tab has heard of it', (await BodyStore.open('same-user')).all('sleep'), [])
const heard = async () => { for (let i = 0; i < 200 && firstTab.all('sleep').length; i++) await new Promise((r) => setTimeout(r, 10)); return firstTab.all('sleep') }
check('and the first tab hears about it by itself', await heard(), [])
const [x, y] = await Promise.all([firstTab.put('sleep', 'n2', { date: '2026-12-17', hours: 5, quality: 2 }), secondTab.put('sleep', 'n3', { date: '2026-12-16', hours: 6, quality: 2 })])
check('two tabs saving at the same moment both keep their record', [x, y, (await BodyStore.open('same-user')).all('sleep').length], [true, true, 2])
process.exit()
