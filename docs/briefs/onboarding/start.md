# Job: a "Getting started" card and "Start over"
**Your files:** `src/body/views/home.tsx` (only to place the card), new `src/body/components/home/getting-started.tsx`, `src/body/lib/getting-started.ts`, `src/body/components/settings/your-data.tsx`, new `src/body/components/settings/start-over.tsx`, `src/body/store.tsx` (only to add one method), new `scripts/body/check-start.ts` (same style as `scripts/body/check-stage.ts` and, for the store, `scripts/body/check-foundation.ts`).

**Getting started:** on Home, under the Today section and above the tape reminder, one glass panel titled "Getting started" with four rows that tick themselves from real records:
- "Do your first workout" → `#/body/training` (a finished workout exists)
- "Log a meal" → `#/body/nutrition` (a meal exists)
- "Log how you slept" → `#/body/body/sleep` (a sleep entry exists)
- "Measure yourself" → `#/body/body/tape` (any tape reading exists, weight doesn't count)
Each row: round tick, label, one short helper line, chevron. Done rows are quiet. A small "2 of 4" beside the title. A 44 px "Hide" button. It shows only for a profile completed in the last 30 days, hides by itself when all four are done, and Hide is remembered per account in localStorage (`sdbt:{userId}:started-hidden`), tied to the profile's completedAt so starting over brings it back. The rules are pure functions in `lib/getting-started.ts` with tests.

**Start over:** at the bottom of Your data in settings, a quiet critical button "Start over". It opens the shared `Sheet`: "This erases everything in SDBT: workouts, meals, sleep, measurements, photos and your setup, on all your devices. SDSB isn't touched." Then "Download a backup first" (the existing download, shared, not copied), a text field "Type ERASE to confirm", and a critical button "Erase everything" that is disabled until the word matches (any case).
It calls a new `store.eraseAll(): Promise<boolean>`: in ONE Dexie transaction every live record of every kind becomes a tombstone exactly as `edit(..., 'delete')` makes one (newer updatedAt, dirty, deleted) except its data is replaced by `{}`, and the device's `photos` table is cleared. Check that `sync.ts`, `recordView` and the server schema (`supabase/body/001_init.sql`) accept empty data on a deleted row; if not, keep the data and say so in the handback. Memory is updated, listeners run, and false with SAVE_ERROR on failure leaves everything as it was. On success also remove this account's old copies in localStorage (`sdbt:{userId}:{kind}` and setup drafts), because `copy-local.ts` would bring them back. The setup screen then appears by itself, since there's no profile.
Test: everything is gone, a new profile can be saved after, unsent() returns the tombstones, records from a server older than the erase don't come back, and another account's data is untouched.

## Rules
- Read first: `.claude/skills/sdbt-look/SKILL.md`, `CLAUDE.md`, `src/body/stage.tsx`, `src/components/layout/stage-shell.tsx`, `src/components/motion.tsx`, `src/components/ui/`, `src/body/store.tsx`.
- Change ONLY "Your files". Anything else you need goes in the handback. No git, browser, dev server, other agents, network or new dependencies. No CSS files, no hex colours: tokens only.
- Both looks (light and dark), 390 px phone and the wide layout (`split:`, panels about 400 px). Targets 44 px or more. Nothing moves with reduced motion.
- Plain, warm, short words a 12-year-old understands. No exclamation marks, no guilt, no health promises.
- React Compiler-friendly (no refs read in render). Small components. Comments only for a why.
- Check: `npx tsc -b`, `npx oxlint <your files>`, `npm run test:body`. End with a 3-line handback: made, files, blockers.
