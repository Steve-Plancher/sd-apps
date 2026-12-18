# Job: an easy first-time setup for SDBT
**Your files:** `src/body/views/setup.tsx`, new files in `src/body/components/setup/`. You may import (not edit) `measure/fields`, `measure/tape-placement`, `training/dial`, `lib/measure`.

Today it is a seven-step form. Make it one easy question per screen that takes about a minute, with the 3D body behind it reacting to each answer.
Keep `SetupView({ userId })`, the saved draft (survives refresh, closing and reopening; use a new draft key `setup-draft-v3`), the retry-safe ids (`attempt`), decimal commas, the plausibility question ("Is it in cm?") and the validators in `lib/measure.ts`.

Layout of each screen: `PageTitle window="window"` whose h1 is the question; a thin progress bar with "Step n of N" for screen readers; the answer; one big primary button at the bottom (56 px); Back as a 44 px button top left of the content except on the first screen. Keyboard Enter continues. Focus moves to the h1 on each screen. Screens slide sideways 24 px (forward and back), by PopIn-style motion on the panels themselves, never a fade on a parent of glass.

Screens, in order:
1. "Let's set up SDBT" / "A few quick questions, about a minute. You can change every answer later." Button "Start".
2. "What do you want most?" Four large choice rows with an icon: Build the gym habit, Get stronger, Build muscle, Lose body fat (same values as GoalKind). Tapping selects and moves on after 250 ms (at once with reduced motion). Coming Back shows the choice, with Continue.
3. "Which are you?" Male, Female, Other, same auto-advance. Other shows "Which 3D body should the app show?" (Male body, Female body) first. The stage shows male until the profile exists: that is fine, don't change the stage.
4. "When were you born?" birthday date field (label "Birthday"), one line why: "Used for your body fat estimate and to keep suggestions safe." ParentNote under 18 as today.
5. "How tall are you?" units as a two-way `Segmented` (US / Metric) that converts what is entered, then `Dial`s: "Height: feet" and "Height: inches", or "Height (cm)". Start at 5 ft 7 in (170 cm) when empty; inches stay 0-11.
6. "What do you weigh?" one `Dial` labelled "Weight (lb)" or "Weight (kg)", step 1, starts at 160 lb / 72 kg when empty. "Skip for now" saves no weight reading.
7. "What does a good week look like?" visits 1-6 as `Segmented` (default 3); changing it picks sensible days (1 Wed; 2 Tue Thu; 3 Mon Wed Sat; 4 Mon Tue Thu Sat; 5 Mon-Fri; 6 Mon-Sat) until the person edits the days; day chips with full aria-labels as today; "Likely gym time"; "Visits count on any day."
8. "Anything we should know first?" the five safety lines from `SafetyFields`, then two big buttons: "No, none of these" and "Yes, something applies". Yes shows "Please check with your doctor before you start." and a Continue button; No moves on.
9. "Want to measure yourself now?" "A tape measure shapes the 3D body like yours. It takes about five minutes, and mornings before eating are best." Buttons "Measure now" and "Remind me on {1st of next month}" (dateLabel(nextMonthStart)).
10. (only for Measure now) eight short screens, one per tape site in TAPE_SITES order: "{Site}" as the question, the stage cue `{ focus: site, rings: [{ site, trend: 'same' }] }`, the existing `MeasurementField` (it has the How to measure help), "Skip this one" and Continue.
Finishing saves readings first, then the profile (as today), removes the draft, sets the address to `#/body/home` and calls `stage.sweep(true)` about 600 ms later.
Cue the body: goal and welcome = 'body' with the starter workout's muscles lit (`highlightFor(STARTER.items)`); height and weight = 'body'; week = 'body'; safety = 'torso'.
The last question's button is "Finish setup" where pressing it ends setup (Remind me is the other way to end it).

## Rules
- Read first: `.claude/skills/sdbt-look/SKILL.md`, `CLAUDE.md`, `src/body/stage.tsx`, `src/components/layout/stage-shell.tsx`, `src/components/motion.tsx`, `src/components/ui/`, `src/body/store.tsx`.
- Change ONLY "Your files". Anything else you need goes in the handback. No git, browser, dev server, other agents, network or new dependencies. No CSS files, no hex colours: tokens only.
- Both looks (light and dark), 390 px phone and the wide layout (`split:`, panels about 400 px). Targets 44 px or more. Nothing moves with reduced motion.
- Plain, warm, short words a 12-year-old understands. No exclamation marks, no guilt, no health promises.
- React Compiler-friendly (no refs read in render). Small components. Comments only for a why.
- Check: `npx tsc -b`, `npx oxlint <your files>`, `npm run test:body`. End with a 3-line handback: made, files, blockers.
