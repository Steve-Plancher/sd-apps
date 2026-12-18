// A person with only a few records, for features.mjs, where each check needs to know exactly what's there. Based on the records in scripts/e2e/body.mjs.
const local = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return local(d) }

export function sampleRecords() {
  const profile = { goal: 'habit', goalNote: '', weeklyTarget: 3, likelyDays: [1, 3, 6], likelyTime: '10:00', birthday: '1991-06-01', gender: 'male',
    bodyModel: 'male', heightCm: 178, weightUnit: 'lb', lengthUnit: 'in', safetyFlag: false, completedAt: `${ago(60)}T12:00:00Z` }
  const workouts = [9, 11, 16, 18, 23].map((n, i) => [`w${n}`, {
    routineId: 'starter', name: 'Starter workout', date: ago(n), kind: i === 1 ? 'short' : 'full', startedAt: `${ago(n)}T15:00:00Z`,
    finishedAt: `${ago(n)}T16:00:00Z`, warmupDone: true, warmupMinutes: 5, items: [{ exerciseId: 'leg-press', sets: 1, reps: 8 }],
    sets: [{ id: `s${n}`, exerciseId: 'leg-press', weight: n > 16 ? 90 : 100, unit: 'lb', reps: 8, repsLeft: 4, at: `${ago(n)}T15:30:00Z` }], feel: 'good' }])
  const readings = [60, 30, 2].flatMap((n, i) =>
    Object.entries({ weight: 198 - i, waist: 39 - i / 2, neck: 16, hips: 41, chest: 42, arm: 14 + i / 4, wrist: 7, thigh: 23, calf: 15 })
      .map(([site, value]) => [`${site}${n}`, { site, value, unit: site === 'weight' ? 'lb' : 'in', date: ago(n) }]))
  const rice = { name: 'Rice', portion: '1 cup', calories: 200, protein: null, estimated: false }
  const kinds = {
    profile: [['profile', profile]], workout: workouts, reading: readings,
    sleep: [['a', { date: ago(1), hours: 7.5, quality: 4 }], ['b', { date: ago(2), hours: 6, quality: 2 }]],
    meal: [['m', { name: 'Lunch', date: ago(0), at: `${ago(0)}T12:30:00Z`, source: 'manual', items: [rice] }]],
    savedMeal: [['sm', { name: 'Rice bowl', items: [rice] }]],
    supplement: [['v', { name: 'Vitamin D', amount: '1000 IU', date: ago(0) }]],
  }
  return Object.entries(kinds).flatMap(([kind, rows]) => rows.map(([id, data]) => ({ kind, id, data, deleted: false, updated_at: '2026-12-01T12:00:00.000Z' })))
}
