# Job: Body tab and first-time setup
Follow `docs/briefs/sdbt/common.md`. Spec: "Accounts and setup", "Body", and section 7 on body fat.

Write only: `src/body/views/body.tsx`, `src/body/views/setup.tsx`, `src/body/components/measure/*`,
`src/body/lib/measure.ts`, `src/body/lib/body-fat.ts`, `scripts/body/check-measure.ts`.
Photos already exist at `/body/measure/<site>.jpg` for every `TAPE_SITES` entry.

`src/body/lib/measure.ts` exports: `SITE_LABELS`, `latest(readings, site)`, `first(readings, site)`,
`series(readings, site, unit)` sorted by date (last entry per day wins), `changeSince(readings, site, unit)`,
`tapeDue(readings, profile, today): boolean` (due from the 1st of each month until every site has a reading that
month; the month of setup is never due), `plausible(site, value, unit): string | null` (a gentle question such as
"That looks high. Is it in cm?", never a block), `HOW_TO: Record<TapeSite, (model) => string[]>`.

`src/body/lib/body-fat.ts`: US Navy formula, all lengths in inches.
- Men: `86.010 * log10(waist - neck) - 70.041 * log10(height) + 36.76`
- Women: `163.205 * log10(waist + hips - neck) - 97.684 * log10(height) - 78.387`
- `estimateBody(readings, profile): { fatPercent, low, high, leanMass, weight, unit, asOf } | null`. Range is plus or minus 4
  points. null when anything needed is missing, impossible, or the result is outside 3 to 60.

How-to steps (2 or 3 short steps each, for measuring alone or with help): snug tape, no squeezing, level all round,
normal breath out. Neck: just below the Adam's apple. Waist: men at the belly button, women at the narrowest point.
Hips: widest part of the buttocks. Chest: fullest part. Arm: flexed, at its biggest. Wrist: just past the wrist bone.
Thigh: top of the thigh, just under the buttock. Calf: widest part.

**How to measure** button beside every tape field, in setup and in the tab. It opens `Sheet` with the photo, the steps, and for
`bodyModel: 'female'` a note that the photo shows a man (and, for waist, to follow the steps instead of the photo).
Closing returns to the same field with nothing lost. Export `TapeHelp({ site, model })`.

**Setup** (`SetupView`): one short screen per step with a progress bar, Back, and answers kept if the app is refreshed
(a `sessionStorage` draft). Steps: goal (default "Build the gym habit") with an optional note; weekly visits (1-6) and likely
days and time; age, gender, 3D body (male or female), height, units; weight; the eight tape measurements; safety check.
Everything is required except the note, and a clear message says what is missing. Height accepts feet and inches or cm.
Safety check: heart or other long-term condition, chest pain or dizziness with activity, a current injury or pain, pregnancy
or recent birth, or a doctor's advice to limit exercise. Any "yes" sets `safetyFlag` and shows "Please check with your doctor before you
start." It does not lock the app. Finishing writes the profile with id `profile` and one reading per measurement.
Under 18: ask them to use the app with a parent or doctor, and never show body-fat numbers.

**Body tab:** three quick cards: sleep (hours and 1-5 quality for last night), weight, tape. Each shows the latest value and
date. The tape card stands out when `tapeDue`. History per site with edit and delete, keeping each entry's original unit.
Estimated body fat as a range with a short "how this is worked out". Edit setup answers at `#/body/body/profile`.
