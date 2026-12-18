# Job: the Today tab
**Your files:** `src/views/today.tsx`, `src/components/dashboard/task-list.tsx`, new files in `src/brain/today/`.

Today is opened many times a day with one thumb. In order:
1. `PageTitle title="Today" window="tall"` with the date under it, as now.
2. One line that leads, large (about 30 px, semibold, tight): the existing headline words ("Two habits down", "Every habit done
   today", "No habits yet") with the existing smaller line. Remove the small ProgressRing: the big rings replace it. Keep
   its "2 of 5 done" for screen readers, and show habit progress as a thin row of marks like `src/body/components/home/week-marks.tsx`
   (make your own in `src/brain/today/`; don't import from Body).
3. Tasks panel: the add field and Add button together at the top, then rows at least 56 px tall.
   - A row can be swiped right to tick (a check is revealed behind it) and left to reveal and reach Delete. Each swipe calls the same function
     as the row's button. Short pulls spring back. Vertical scrolling must never be blocked. A repeating task springs back with its new date.
   - Keep the visible tick circle. The delete button must remain reachable by tap, mouse, keyboard and screen reader, as now.
   - Rows enter, leave and move with `LAND` (motion's `layout`/`AnimatePresence`), while a row that is leaving is `inert`. No list animation on first load.
   - Put overdue and today's tasks first visually ONLY by a small quiet heading inside the panel ("Overdue and today", "Later", "No date", "Done today")
     when at least two of those groups exist. Keep the server's order inside each group.
4. Habits panel with "Manage": rows as now, with streaks and tick circles.
5. Rings: `dayRings(habits, entriesByHabit, day)`, with an honest label that says how many are done today. When a tick turns a habit ON, pulse its piece in the
   outer ring (ring index = rings.length - 1, piece = the habit's index). When that tick completes every habit, sweep too. Nothing on unticking or on load.
   Tapping a piece opens that habit (`href.habit`), unless there are no habits.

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
