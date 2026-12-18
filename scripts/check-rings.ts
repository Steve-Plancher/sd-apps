// Run with: npm run test:rings
import { dayAt, dayRings, weekRings, weeksOf } from '@/brain/rings'

let failed = 0
const check = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      got ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`}`)
}
// 18 December 2026 is a Friday.
const day = '2026-12-18', habits = [{ id: 1 }, { id: 2 }]
const ticks = new Map([[1, new Set(['2026-12-18', '2026-12-13'])], [2, new Set(['2026-12-17'])]])
check('today is the outer ring, a piece per habit', dayRings(habits, ticks, day, 3).rings, [[0, 0], [0, 1], [1, 0]])
check('the week: a ring per habit, Sunday first, one day still to come', weekRings(habits, ticks, day), { rings: [[1, 0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 1, 0, 0]], ahead: 1 })
const weeks = weeksOf((d) => (ticks.get(1)!.has(d) ? 1 : 0), day, 2)
check('whole weeks, this one outside', [weeks.rings, weeks.ahead], [[[0, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 1, 0]], 1])
check('values stay between 0 and 1, and the future is empty', weeksOf(() => 5, day, 1).rings, [[1, 1, 1, 1, 1, 1, 0]])
check('a picked piece is the right day', [dayAt({ ring: 1, piece: 5 }, day, 2), dayAt({ ring: 0, piece: 0 }, day, 2)], ['2026-12-18', '2026-12-06'])
check('no habits: an empty young tree', dayRings([], ticks, day).rings.length, 5)
// The clocks go forward on 14 March 2027 in New York: days must not slip.
check('weeks survive a clock change', dayAt({ ring: 0, piece: 6 }, '2027-03-18', 2), '2027-03-13')
if (failed) { console.error(`${failed} failed`); process.exit(1) }
console.log('All ring checks passed')
