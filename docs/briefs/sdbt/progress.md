# Job: Progress tab and Sunday review
Follow `docs/briefs/sdbt/common.md`. Spec: "Progress" and "Weekly review and coaching".

Write only: `src/body/views/progress.tsx`, `src/body/components/progress/*`, `src/body/lib/coach.ts`,
`src/body/lib/progress.ts`, `scripts/body/check-coach.ts`, `scripts/body/check-progress.ts`.

`src/body/lib/coach.ts` (rules, never AI):
- `suggest(workouts, weekStart, unit): Suggestion[]`, at most one per exercise trained in the last 14 days:
  - Best set of each of the last two visits with that exercise did all planned reps with 3+ left, same weight: `increase` by
    the exercise's `stepLb` (kg: the nearest of 1, 2, 2.5, 5), never more than 10%, except the smallest step is always allowed.
  - Missed planned reps on two visits in a row: `ease` by about 10%, or `hold` if already light.
  - Visits under two weeks apart are required. After 14+ days away from an exercise: `ease` by about 10%.
  - No effort logged, null weight, changed weight, or `stepLb: 0`: no increase.
  - Assisted pull-up is reversed: less assistance is harder. Handle it correctly.
- `reviewReady(now): { weekStart }`: Sunday from 17:00 covers that week; other days cover the week just ended.
- `needsReason(workouts, profile, review, now): boolean`: the reviewed week is under target, setup was finished before
  that week began, and it was not answered or skipped. Ask once only, about the latest week only.
- `steadyWeeks(workouts, profile, now): number`, and a suggestion of a little more (a set, or 5 minutes of cardio) at 4+.
- `welcomeBack(workouts, now): boolean` when the last finished visit followed a 7+ day gap.

Screen:
- At the top, the Sunday review card when there is something in it. Short of goal: "What got in the way?" with Tired, Work, Sick,
  Sore, Other, an optional note, and Skip. No red, no guilt. Then each suggestion with its why, **Accept** or **Keep the same**.
  Reviews are stored with id = weekStart. Decided suggestions stay decided and are never regenerated.
- Cards, visits first: this week against goal with the last 8 weeks and full and short counts; strength; weight; tape; body-fat
  range; nutrition (logged days only); sleep. Each opens a trend at `#/body/progress/<area>` with an accessible text summary.
- Strength compares the same exercise only, at similar effort (reps left within 1 and the same reps): "90 lb × 8 to 100 lb × 8
  at similar effort". Otherwise say there isn't a fair comparison yet. Under 3 points: "Not enough data yet".
- Tape: say "size change". Weight: show readings plus a 7-day average, no good or bad colors.
- Workout history at `#/body/progress/workouts`, each at `#/body/progress/workout:<id>`: correct sets, date, feel, full or short, or delete
  with confirmation. Include open-ended dates across units.
- **Summary for my doctor**: a plain printable page (`window.print()`) and a Copy button. Chosen date range, facts and sample sizes only,
  estimates labelled, nothing sent anywhere. Add print styles inside the component with Tailwind `print:` classes.
- Body-fat numbers: import `estimateBody` from `@/body/lib/body-fat` (another session is writing it; its signature is
  `estimateBody(readings: Rec<'reading'>[], profile: Profile): { fatPercent: number; low: number; high: number; leanMass: number;
  weight: number; unit: WeightUnit; asOf: string } | null`). Create that file as a stub returning null so your build passes; yours is discarded.
