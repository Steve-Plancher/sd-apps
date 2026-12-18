# Job: Settings, completed tasks and sign-in
**Your files:** `src/views/settings.tsx`, `src/views/history.tsx`, `src/components/settings/shared.tsx`, `src/components/auth/sign-in.tsx`, new files in `src/brain/settings/`.

`shared.tsx` is also used by Body's settings (`src/body/views/settings.tsx`): keep its exports and props, and make it look right in both (use tokens; don't edit Body).
**Settings:** the same five sections and headings, in the same order and words. Appearance uses `Segmented kind="radios"`. Reminder times become one glass panel of 52 px rows with the same checkboxes.
Put the "Tasks with no time are due at" row in that same panel, since they belong together. Notifications keep every state: needs Home Screen, unsupported, blocked, off, on, busy, test sent, failed.
Split the file into small components in `src/brain/settings/`.
**Completed tasks:** back link, title, then days. Day headings are sentence case and stick under the header while their day scrolls (the header is 64 px plus the safe area). One glass panel per day. "Load more" as now, with a busy state that stops double presses. Errors as now.
**Sign-in:** it is shown without the shell. Make it its own quiet scene: the real `RingsStage` behind it isn't available there without motion providers, so wrap what you need in `AppMotion`
and render `<RingsStage />` with no cue (an empty young tree), the form in one `glass-thick` panel in the lower part on phones and on the right from `split:`. Keep every behaviour, message, autocomplete attribute and the remember-this-device
rule (saved before the session is written). The page must be usable before and without the rings, and scroll on short phones with the keyboard open.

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
