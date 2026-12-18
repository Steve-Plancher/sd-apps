# Job: Habits and the habit screen
**Your files:** `src/views/habits.tsx`, `src/views/habit-detail.tsx`, new files in `src/brain/habits/`.

**Habits:** `PageTitle window="window"`. Rings: `weekRings(...)`; the label names how many days are ticked this week. Tapping a ring opens that habit.
Then the add field, then "This week": one glass panel with a block per habit: name, streak, chevron, and the seven days as 44 px targets that read
as one connected strip. Neighbouring ticked days join into a single pill, so a run looks like a run. Ticking pulses that ring's piece
(ring = habit index, piece = day index). No sweep here, except when a tick makes a new longest streak of 7 days or more.

**Habit:** back link, then `PageTitle window="tall"` with the habit's name. Rings: `weeksOf(d => ticked.has(d) ? 1 : 0, day, 26)`; tapping a piece moves the calendar below
to that day's month (use `dayAt`), and never ticks anything. The streak leads: a number about 72 px light, with "day streak", the flame, and
"Best so far". Then this week, this month and all time in one row. Then the month calendar: round 44 px days, joined runs as on Habits, today ringed, future days disabled.
Changing month slides the grid sideways (also by swiping it left or right, like the buttons). Ticking a day pulses its ring piece when it is within the 26 weeks.
Delete uses the shared `Sheet` with the same button words.
If there are more than 64 habits or weeks the scene keeps only the last 64 rings: indexes must not be wrong then.

## Rules for every job
- You are one of five agents, each in your own copy of the repo. Change ONLY the files listed under "Your files".
  New files go in the folder named there. Anything else you need: write it in the handback, don't change it.
- Read first: `.claude/skills/sdsb-look/SKILL.md`, `docs/superpowers/specs/2026-12-18-sdsb-refresh-design.md`,
  `scripts/e2e/brain-features.mjs` (lines for your area), `src/components/motion.tsx`, `src/components/layout/stage-shell.tsx`,
  `src/brain/stage.tsx`, `src/brain/rings.ts`, `src/components/ui/*`. For the finished look see `src/body/views/home.tsx`,
  `src/body/views/progress.tsx`, `src/body/components/training/swipe-card.tsx`.
- NO FEATURE MAY BE LOST. Every label, role, aria text, route, limit, undo and message in the current file must still
  work and keep its exact words, because the tests find things by them. You may add.
- Don't change data calls, `use-brain.ts`, database, tests, dependencies, CSS files or colours. Use tokens, never hex.
- Both themes must work. No `sm:`; wide layout is `split:`. The panel column is about 390-420 px wide even on a computer.
- Motion only as the skill says, and nothing moves with reduced motion. Keep React Compiler-friendly code: no refs read in render.
- Match the code style around you: short comments that say why, no dead code, no TODOs.
- Never start a browser, a dev server, other agents, or use git. No network.
- Check with `npx tsc -b`, `npx oxlint <your files>` and `npm run test:rings`. All must be clean of new problems.
- End with a 3-line handback: what you made, files, blockers.
