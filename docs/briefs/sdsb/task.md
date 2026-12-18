# Job: the task screen
**Your files:** `src/views/task-detail.tsx`, new files in `src/brain/task/`.

Editing a task should feel like one calm sheet of choices, not a long form. The rings step back here (no `window`, no cue).
1. Back link, then the title as the page's big text (about 30 px semibold, still the same textarea that saves by itself) with its tick circle.
   Include an `h1` for screen readers.
2. One glass panel, "When": the due label large (overdue in critical), Clear, then quick dates (Today, Tomorrow, Next week, Pick a date) as 44 px pills
   in a wrapping row, then the time row, then Repeat with its interval and unit and its sentence about what happens next.
3. One glass panel: Priority as `Segmented kind="radios"` (keep flag icons; the chosen one must still say its level in words), and Note with its
   150 limit, counter and Undo.
4. "Changes save as you make them.", then Delete task. Confirming uses the shared `Sheet`, with the same button words
   ("Delete this task", "Cancel") and one sentence that says finished times stay in the history.
Opening parts (time row, repeat details, note field) grow open with motion's height or layout animation and never jump the page.
Split the file into small components; today it is 400 lines. Keep the timers, flushing on leave, and the order of saves exactly as they are,
including that typing is never overwritten while you type.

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
