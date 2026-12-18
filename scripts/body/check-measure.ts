import { estimateBody } from '@/body/lib/body-fat'
import {
  HOW_TO, changeSince, decimal, first, heightInCm, latest, newestFirst,
  personalError, plausible, profileAnswers, profileDraft, scheduleError, series, tapeDue,
} from '@/body/lib/measure'
import { convertLength, convertWeight } from '@/body/lib/units'
import { TAPE_SITES, type Profile, type Reading } from '@/body/types'
import { check } from './check'

const profile: Profile = {
  goal: 'habit', goalNote: '', weeklyTarget: 3, likelyDays: [1, 3, 6], likelyTime: '10:00',
  birthday: '1991-06-01', gender: 'Man', bodyModel: 'male', heightCm: 177.8, lengthUnit: 'in', weightUnit: 'lb',
  safetyFlag: false, completedAt: '2026-12-18T12:00:00Z',
}
const reading = (site: Reading['site'], value: number, unit: Reading['unit'], date = '2026-12-18'): Reading =>
  ({ site, value, unit, date })

const readings = [
  reading('waist', 35, 'in', '2026-12-20'),
  reading('waist', 101.6, 'cm', '2026-12-01'),
  reading('waist', 39, 'in', '2026-12-01'),
  reading('waist', 91.44, 'cm', '2026-12-20'),
  reading('neck', 15, 'in'),
]
check('Latest uses the reading date and keeps the last entry on a tie', latest(readings, 'waist')?.unit, 'cm')
check('First keeps the final entry on the first day', first(readings, 'waist')?.value, 39)
check('Series sorts dates, picks the last entry each day, and converts units', series(readings, 'waist', 'in'), [
  { date: '2026-12-01', value: 39 }, { date: '2026-12-20', value: 36 },
])
check('Change is the signed difference since the first day', changeSince(readings, 'waist', 'in'), -3)
check('One day has no change yet', changeSince(readings, 'neck', 'in'), null)
check('Missing site has no series', series(readings, 'hips', 'in'), [])
check('An incompatible display unit has no series', series(readings, 'waist', 'kg'), [])
check('History keeps both entries on the same day, newest first', newestFirst(readings.slice(0, 4)).map((entry) => entry.value), [91.44, 35, 39, 101.6])
check('Comma and point decimals are accepted', [decimal(' 7,25 '), decimal('7.25'), decimal('.5')], [7.25, 7.25, 0.5])
check('Blank, partial and non-finite input are rejected by parsing', ['', '2,3.4', '12lb', 'Infinity'].every((s) => Number.isNaN(decimal(s))))
check('Height accepts feet and inches or cm', [heightInCm('in', '', '5', '10'), heightInCm('cm', '177,8', '', '')], [177.8, 177.8])
check('Height rejects an out-of-range inch remainder', Number.isNaN(heightInCm('in', '', '5', '12')))
check('A plausible reading has no hint', plausible('wrist', 7, 'in'), null)
check('A likely unit mix-up has a gentle hint', plausible('waist', 85, 'in'), 'That looks high. Is it in cm?')
check('All tape sites have short directions', TAPE_SITES.every((site) => HOW_TO[site]('male').length >= 2 && HOW_TO[site]('female').length <= 3))
check('Waist placement follows the body model', [HOW_TO.waist('male')[0].includes('belly button'), HOW_TO.waist('female')[0].includes('narrowest')], [true, true])

const setup = profileDraft()
check('Setup starts with the habit goal and the suggested schedule', [setup.goal, setup.weeklyTarget, setup.likelyDays, setup.likelyTime], ['habit', 3, [1, 3, 6], '10:00'])
check('Setup requires a likely day and time', [
  scheduleError({ ...setup, likelyDays: [] }), scheduleError({ ...setup, likelyTime: '' }),
], ['Choose at least one likely gym day.', 'Choose a likely gym time.'])
check('Setup points to the missing body model', personalError({
  ...setup, birthday: '2015-06-01', gender: 'Woman', feet: '5', inches: '5',
}), 'Choose a 3D body.')
const draft = { ...profileDraft(profile), lengthUnit: 'cm', cm: '177,8', safetyFlag: true } as const
check('Profile answers keep the height in centimeters and carry the safety flag', [
  personalError(draft), profileAnswers(draft).heightCm, profileAnswers(draft).safetyFlag,
], ['', 177.8, true])

const january = TAPE_SITES.map((site) => reading(site, 30, 'cm', '2027-01-01'))
check('Setup month never prompts for tape', tapeDue([], profile, '2026-12-31'), false)
check('A new month is due on day one', tapeDue([], profile, '2027-01-01'))
check('One missing site keeps tape due', tapeDue(january.slice(1), profile, '2027-01-01'))
check('All eight sites clear the reminder', tapeDue(january, profile, '2027-01-01'), false)
check('Future measurements cannot clear a reminder', tapeDue(
  [...january.slice(1), { ...january[0], date: '2027-01-02' }], profile, '2027-01-01',
))
check('Last month does not clear the new month', tapeDue(january, profile, '2027-02-01'))
check('Setup completed at a local month boundary still gets its own month', tapeDue([], {
  completedAt: new Date(2027, 0, 31, 23, 59).toISOString(),
}, '2027-01-31'), false)

const man = [reading('neck', 15, 'in'), reading('waist', 36, 'in'), reading('weight', 180, 'lb', '2026-12-19')]
const manBody = estimateBody(man, profile)
check('Male example gives 21.25% fat and 141.75 lb lean mass', [
  manBody?.fatPercent.toFixed(2), manBody?.leanMass.toFixed(2), manBody?.unit, manBody?.asOf,
], ['21.25', '141.75', 'lb', '2026-12-19'])
check('Range extends exactly four points each way', [
  manBody?.low.toFixed(2), manBody?.high.toFixed(2),
], ['17.25', '25.25'])

const woman = [
  reading('neck', convertLength(13, 'in', 'cm'), 'cm'),
  reading('waist', 30, 'in'),
  reading('hips', 101.6, 'cm'),
  reading('weight', 150, 'lb'),
]
const female = { ...profile, bodyModel: 'female', heightCm: 165.1, weightUnit: 'kg' } as const
const womanBody = estimateBody(woman, female)
check('Female example uses hips, mixed length units, and the preferred weight unit', [
  womanBody?.fatPercent.toFixed(2), womanBody?.leanMass.toFixed(2), womanBody?.unit, womanBody?.weight.toFixed(2),
], ['31.09', '46.89', 'kg', convertWeight(150, 'lb', 'kg').toFixed(2)])
check('Female estimate needs hips', estimateBody(woman.filter((entry) => entry.site !== 'hips'), female), null)
check('A positive current weight is required', estimateBody(man.slice(0, -1), profile), null)
check('Under 18 never gets an estimate', estimateBody(man, { ...profile, birthday: '2015-06-01' }), null)
check('Invalid height cannot produce an estimate', estimateBody(man, { ...profile, heightCm: Infinity }), null)
check('An impossible log input cannot produce an estimate', estimateBody([man[0], man[2], reading('waist', 15, 'in')], profile), null)
check('A result below 3 or above 60 is rejected', [16, 150].every((waist) =>
  estimateBody([man[0], man[2], reading('waist', waist, 'in')], profile) === null))
