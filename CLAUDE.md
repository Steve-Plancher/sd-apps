# SD APPS

SDSB is Steve Digital Second Brain for tasks, habits and insights. SDBT is
Steve Digital Body Tracker for training, nutrition, body measurements and progress.
Treat every change as something that has to coexist with months of real data
already in the database.

Hosted on **Vercel**, with a self-hosted Supabase behind a Cloudflare Tunnel.
The public repo is `Steve-Plancher/sd-apps`. The same backend is meant to serve
the future iOS app.

## Running it

```bash
cp .env.example .env.local   # then fill in your own URL and publishable key
npm run dev                  # Vite on :5173
```

The dev server connects to the backend in its environment. When that points to
production, local changes touch real data. Use made-up data for tests.

## Brain shape

Three tabs: **Today** (tasks, swipe right to tick; today's habits), **Habits** (this week per habit; tap → streak,
stats and a tickable month calendar) and **Insights** (Week/Month/Year rate, trend, consistency map, highlights).
Behind every Brain screen stand the **growth rings** (`src/brain/`), one small shader drawn from real habits. Use the
`sdsb-look` skill before touching a Brain screen. Both sides share the frame (`components/layout/stage-shell.tsx`,
`lib/room.ts`) and motion (`components/motion.tsx`). Phones get a floating tab bar; from 44rem the stage sits left, panels right.

```
supabase/migrations/   schema + RLS (the source of truth for the database)
src/lib/router.ts      hash routes: #/today #/tasks/<id> #/habits #/habits/<id> #/insights
src/lib/tasks.ts       due-date wording and priority labels, shared by list and detail
src/lib/supabase.ts    client + "remember this device" session storage
src/lib/api.ts         typed data calls; user_id comes from the DB default
src/lib/dates.ts       DayKey helpers, streaks, month grid, weekday totals
src/hooks/             use-auth, use-brain (data + mutations), use-theme
src/views/             one file per screen
src/components/        auth/, brand/, layout/ (shell, titles), dashboard/, ui/
branding/v1/final/     Growth Rings brand pack (tokens JSON is the reference)
```

Hash routes need no Vercel rewrites and keep the phone's back gesture working.

## Brain and Body (SDBT)

One codebase, two workspaces and one version. Tapping the top-left logo flips
between them. See the [architecture guide](docs/guide/architecture.md). Body's
database and sync are live. The AI and reminders are written and await deployment
(`supabase/body/README.md`).

- The address decides the side. `#/body` and `#/body/...` open Body. Other routes open Brain (`src/lib/workspace.ts`).
- `src/body/` is its own chunk. It must never import Brain's hooks or `lib/api.ts`, and Brain must never
  import Body's data. They share only the sign-in (`src/body/cloud.ts`), theme, shell and UI tokens.
- **Body data is local-first.** `src/body/store.tsx` saves each change to IndexedDB (Dexie) at once, per account.
  `sync.ts` then sends it to Body's own database (`VITE_BODY_API_URL`), where the newest edit wins.
  Settings also has a backup file. `src/body/types.ts` holds the stored shapes: add optional
  fields, never rename or repurpose one.
- Weeks run Monday to Sunday (`lib/week.ts`), unlike Brain's habit week. Any day counts toward the goal.
- Coaching is plain rules (`lib/coach.ts`), shown only in the weekly review. The AI only drafts workouts and
  meals, through `supabase/functions/body-ai` to a self-hosted model. There is no outside AI.
- `data/exercises.ts` is the checked list; nothing else can be planned or suggested. Media comes from wger.
- Body's Home scene draws the 3D body. `scripts/body3d/build.mjs` rebuilds the models and
  `data/rings.json`. No floor, rings underfoot, skin grid or genitals. Its lats, abs, biceps
  and triceps are CC BY-SA, so the Credits page must keep its credit and download links.
- Muscle pictures (`public/body/muscles`) are renders of that body: rerun `scripts/body3d/icons.mjs` if its look changes.
- **Look and motion: use the `sdbt-look` skill before touching any Body screen.** One 3D body (`src/body/stage.tsx`) stands behind
  every screen; `shell.tsx` is Body's own frame. Each app keeps its own look and icon (`hooks/use-theme.ts`, `lib/app-icon.ts`, and the script in `index.html` that does the same before first paint). In light, the 3D body stands in a dark window (`WINDOW` in `stage.tsx`). All movement stops with reduced motion.
- Progress photos live in their own Dexie table, on the device only: never synced, never in the backup, not offered under 18.
- Body fat is an estimate, shown as a range and never for under-18s. Say "size change", never "muscle gained".
- Body's palette is the `[data-workspace='body']` block in `src/index.css`; `--holo-*` is the 3D body.

Steve's rule: **no feature may ever be lost**. `scripts/e2e/brain-features.mjs` and `scripts/compare/features.mjs` use every one. Add new features to the matching list.

Checks: `npm run test:rings`, `npm run test:body` (logic, plus the real schema in an in-memory Postgres), `npm run test:workspace`,
and `npm run test:e2e` (Chromium against a fake server with made-up data, never the live database). Codex's
sandbox can't start Chromium, so run the browser tests from the main session.

## Security model

- Row-level security limits account records to their owners. Body has a narrow,
  opt-in rule for sharing finished workouts. Signed-out users lack access to
  app records.
- Keep public sign-ups disabled and create accounts by hand. Keep the hosted
  minimum password length at 10. Sign-in uses a password or an email magic
  link (`shouldCreateUser: false`).
- "Remember this device" (`src/lib/supabase.ts`) picks the session store.
  It uses localStorage by default and sessionStorage when unticked.
- The secret/service key never goes in this repo or in Vercel env.

## Applying migrations

Use the numbered migrations for each app. Apply them to the intended database.
Keep backups and follow the deployment's private runbook. See
[`supabase/body/README.md`](supabase/body/README.md) for the Body schema rules.

## Reminders (Web Push)

- Settings (`#/settings`, gear top-right) holds Appearance, Notifications,
  reminder offsets (30 min, 1 h, 3 h, 1/2/5 days), the default time for
  date-only tasks, and Sign out. Stored in `user_settings` (one row per user,
  with the browser's IANA timezone kept current by `use-settings`).
- Each device that turns notifications on is a row in `push_subscriptions`.
  iPhone only allows this when SDSB is opened from the Home Screen (iOS 16.4+).
- `pg_cron` job `sdsb-reminders` calls the `send-reminders` Edge Function every
  minute with a shared secret from Vault (`sdsb_cron_secret`). The function
  asks `due_reminders()` what's due, claims each one in `reminder_log` (so it
  sends once; `due_at` is in the key, so moving a due date re-arms it) and
  pushes via `npm:web-push`. Dead subscriptions (404/410) are deleted.
- A reminder only goes out within 15 minutes of its moment and before the
  task is due, so nothing stale is sent in a burst.
- Keep the private VAPID key and `CRON_SECRET` in backend secrets. The public
  key is also `VITE_VAPID_PUBLIC_KEY` in Vercel. Deploy the checked-in function
  with its configuration and schedule.
- The build turns `src/sw.ts` into `sw.js`. It shows the push and opens
  `#/tasks/<id>` when it's tapped.

## Versioning

Every shipped change gets a version. `package.json` holds it; `vite.config.ts`
injects it into the build along with the commit and build time, and it shows at
the bottom of Settings (`src/lib/version.ts`).

After committing a change:

```bash
npm run release          # fix or small change   1.0.0 -> 1.0.1
npm run release minor    # new feature           1.0.1 -> 1.1.0
npm run release major    # big rework            1.1.0 -> 2.0.0
```

That bumps the version, tags the commit `vX.Y.Z` and pushes both. Use the
signed-in GitHub CLI so it also publishes a release. Vercel deploys from the
push. The script refuses to run with uncommitted changes or when the current
commit and `origin/main` differ. See the [release guide](docs/guide/releasing.md).

**What's new window:** it reads `CHANGELOG.md` at build time (`src/lib/updates.ts`). Give each version a `Type:` line
(New features, Security, Fixes) and plain, short lines under `### SDSB`, `### SDBT` or `### SDSB and SDBT`. The card
(`components/whats-new.tsx`) shows once per app and device, only on a home screen, first four lines. Fixes stay quiet.

**Checking a deploy landed:** check the short commit shown in Settings or find
it in the live bundle. Build time changes the bundle hash on every build.


## Conventions

- **Dates are `YYYY-MM-DD` local-time strings** (`DayKey`), never `Date` objects
  in state or over the wire. Timezone drift silently corrupts streaks.
- **Colors come from CSS custom properties** in `src/index.css` — never a hex in
  a component. Light and dark are both designed; `--seq-*` is the heatmap ramp
  and on dark its brightest step means "most".
- Streak **text** uses `--warning` (darker orange that passes 4.5:1); the flame
  icon may use `--streak-icon` (Pearl's brand orange).
- The logo is `components/brand/logo.tsx`, drawn in theme colors. The SVGs in
  the brand pack are wrong (rings upside-down); the PNG masters are correct.
- Recharts marks use `isAnimationActive={false}`.
- Mutations are optimistic in `use-brain.ts`; on failure the error banner shows
  and state resyncs from the server.

## Schema notes

- `habit_entries` has `UNIQUE(habit_id, date)`; ticking a day is an upsert,
  unticking a delete.
- `tasks.completed_at` is stamped by a trigger whenever `done` changes.
- Habits have `archived` in the schema; the UI currently hard-deletes.

## Notes and repeating tasks

- A task's note is capped at **150 characters**, enforced in the form and by a
  `check` constraint on `tasks.notes`.
- Repeat is `repeat_every` + `repeat_unit` (`hour|day|week|month`), so "every 15
  days" and "monthly on the 15th" both work. `src/lib/recurrence.ts` owns the
  maths: it always advances at least one interval (finishing early must not
  leave a task due again the same evening) and keeps stepping past missed
  occurrences. `addMonths` clamps (31 Jan + 1 month = 28 Feb).
  `npm run test:recurrence` runs the checks in `scripts/check-recurrence.ts`.
- A repeating task never sits ticked: `toggleTask` in `use-brain.ts` records a
  `task_completions` row and rolls `due_date`/`due_time` forward, with an Undo
  toast. Reminders re-arm by themselves, since `reminder_log` is keyed by
  `due_at`.
- Today's list shows open tasks plus anything finished **today** (so it can be
  seen and undone); older finished tasks drop off and live in the history.
  Tasks are never auto-deleted.
- `task_completions` keeps a title snapshot and sets `task_id` to null when the
  task is deleted, so history survives. Read-only at `#/settings/history`.

## Scope

The target includes a future **native iOS app** (Expo + EAS). The hosted web app
is the proving ground for the data model.

**A separate notes or linking workspace is out of scope.** Brain is a todo and
habit tracker. Don't re-propose it.
