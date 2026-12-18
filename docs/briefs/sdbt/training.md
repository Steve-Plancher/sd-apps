# Job: Training tab
Follow `docs/briefs/sdbt/common.md`. Spec: "Training" and "Accounts and setup".

Write only: `src/body/views/training.tsx`, `src/body/components/training/*`, `src/body/lib/training.ts`,
`scripts/body/check-training.ts`.

`src/body/lib/training.ts` must export these (other tabs use them):
- `openWorkout(workouts): Rec<'workout'> | null`
- `activeRoutine(routines): Routine & { id: string }`: the active one, else STARTER with STARTER_ID.
- `startWorkout(routine, now: Date): Workout`
- `toShort(workout, routine): Workout` and `toFull(workout, routine): Workout`: never drop logged sets.
- `prefill(exerciseId, workouts, reviews, unit): { weight: number | null; reps: number | null; repsLeft: number | null; fromDate: DayKey | null; suggested: boolean }`:
  the last finished set of that exercise, converted to `unit`. An accepted suggestion newer than that
  set replaces its weight and sets `suggested`.
- `offersSecondSet(workouts, now): boolean`: true from the second Body week after the first finished visit,
  if at least one first-week visit felt "good" and none felt "rough".
- `visitCounts(workouts): { full: number; short: number }`

Screen behavior:
- No open workout: name, exercise list, full and short visit counts, one big **Start workout** button.
  It must work every day; never say a day was missed. Starting creates the open workout at once.
- Open workout: one step at a time, warm-up first. Show step position, exercise name, main muscles,
  `WatchHow`, the steps behind a disclosure, plan ("1 set of 8") and last time ("Last time: 90 lb × 8, 4 left").
- Weight and reps are prefilled and adjustable with big minus and plus buttons (weight steps by `stepLb`,
  or the nearest sensible kg step) or by typing. "Reps left" 0 to 5+ is optional. One large **Done** logs the set
  and moves on. First time on a machine: weight is blank, with "Pick a light weight you could lift about
  4 more times." Done still works with a blank weight, stored as null.
- Skip, go back to any step, undo or correct a logged set, and add an extra set. When `offersSecondSet`,
  show a quiet optional "Second set".
- A **Short version** button inside the workout, with a way back to the full one.
- Finish: summary, one optional "How did it feel?" tap (good, ok, rough), and **Finish visit**. Short and full both get a
  warm "That counts". Finishing early is allowed once anything is logged. Discarding needs confirmation.
- No timer anywhere. Refreshing or leaving and returning lands on the same step.
- A workout left open from an earlier day: offer to finish it for the day it happened or discard it.
- **Edit routine** (`#/body/training/routine`): rename, reorder, add from the exercise list with search, remove, change sets
  and reps, edit the short version, and restore the starter plan. Editing STARTER saves a real record with id STARTER_ID.
- The `id` prop is the part after `#/body/training/`.
