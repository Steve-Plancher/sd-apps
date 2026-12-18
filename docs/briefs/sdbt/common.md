# Rules for every SDBT tab job

You are building one tab of SDBT, the Body side of this React 19 + TypeScript + Tailwind 4 app.
Your current folder is your own git worktree. Other sessions are building the other tabs.

Read first: `CLAUDE.md`, `docs/superpowers/specs/2026-12-17-sdbt-design.md`, `src/body/types.ts`,
`src/body/store.tsx`, `src/body/lib/*`, `src/body/data/exercises.ts`,
`src/body/components/exercise-media.tsx` (has `Sheet`, `WatchHow`, `ExerciseSteps`), and
`src/views/today.tsx` + `src/views/habit-detail.tsx` for house style.

- Write only the files your brief lists. If a shared file needs a change, say so in the handback.
- Never import from `@/hooks/use-brain`, `@/hooks/use-settings`, `@/lib/api` or `@/lib/supabase`.
- Never launch a browser (Chromium, Playwright): the sandbox makes it crash. The main session tests in browsers.
- Never open `.env.local`, start the dev server, use the network, or run git commands that write.
- No new packages. Recharts, lucide-react and date-fns are installed. Recharts marks use
  `isAnimationActive={false}`; load Recharts views with `React.lazy`.
- Colors only through the Tailwind tokens already in use (`text-ink`, `bg-surface-1`, `text-accent`,
  `border-border`, ...). No hex values. `accent-soft` is for marks, not text.
- Dates are local `YYYY-MM-DD` strings (`DayKey`). Never `toISOString().slice(0, 10)`.
- Save through `useStore().put(kind, id, record)`. It saves at once and is synchronous. New records use
  `newId()`. There is no loading state and no save button unless the brief asks for one.
- Old records must keep loading: do not change stored shapes in `types.ts`.
- Phone first (390 px wide, one hand), then desktop. Touch targets at least 44 px, inputs at least
  16 px text with the right `inputMode`. Accept a comma or a point as the decimal mark.
- Real labels, visible focus, `aria-live` where something changes silently, reduced motion respected.
- Plain, warm, short copy. Never guilt, medical claims, or "muscle gained". Estimates say "estimate".
- Keep logic in pure functions under `src/body/lib/`, tested in a `scripts/body/check-*.ts` file that
  uses `check` from `./check`. Pass "today"/"now" in as arguments so tests are repeatable.
- Small readable components. No dead code, no TODOs, no comments that restate the code.

Before finishing, run and fix: `npx tsc -b`, `npm run test:body`, `npm run lint` (no new warnings
in your files except fast-refresh ones), `npx vite build --outDir node_modules/.tmp/build`.
Then reread your diff once, looking for bugs, edge cases and needless re-rendering, and improve it.
End with a handback: what works, files, anything you need changed in shared files, known gaps.
