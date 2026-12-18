# Job: Insights
**Your files:** `src/views/insights.tsx`, `src/components/dashboard/trend-chart.tsx`, `src/components/dashboard/habit-heatmap.tsx`, new files in `src/brain/insights/`.

1. `PageTitle window="tall"`. Rings: `weeksOf(d => count(d) / habits, day, weeks)` with 13 weeks for Week and Month, 52 for Year. Changing the range regrows them by itself.
   Tapping a piece says that day: select it in the consistency map and show its "3 of 5 habits".
2. Week, Month, Year as `Segmented kind="tabs"`.
3. The completion rate leads: about 64 px light with `<Roll>`, and a plain sentence beside it naming the period.
4. "Habits completed": the Recharts area chart, restyled (2.5 px line, quiet grid, a dot on the last point, `isAnimationActive={false}`). Its values must be reachable without
   a mouse: touching and dragging along it, and a "View data" list like `DataList` in `src/body/components/progress/ui.tsx` (write your own, don't import it).
5. "Consistency": the heatmap with rounder cells, month and weekday names, legend and tooltip as now. Tapping or focusing a day shows its count too (today that is hover only).
   The year still scrolls sideways inside its panel and opens at the newest week.
6. "Highlights" as now, including the note about what each covers. Keep the `dl`.
Invent no new claims about causes. Numbers are computed exactly as now.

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
