# SDSB — Steve Digital Second Brain

Personal daily todo list + habit tracker with graphs. Single user, built to be
extended continuously — treat every change as something that has to coexist
with months of real data already in the database.

Hosted on **Vercel** (auto-deploys from `main` on GitHub `Steve-Plancher/sdsb`,
private), data in a **self-hosted Supabase** stack on Steve's homelab, reached at
`https://sdsb-db.steveplancher.com` through a Cloudflare Tunnel (since
2026-11-16; the old Supabase cloud project was deleted). The same backend is
meant to serve the future iOS app.

## Running it

```bash
cp .env.example .env.local   # then fill in the URL + publishable key
npm run dev                  # Vite on :5173, talking to the hosted Supabase
```

There is no local database. Dev and production share the one Supabase backend,
so local testing touches real data.

## Shape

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

One app, two workspaces. Tapping the top-left logo flips between them. The design is in
`docs/superpowers/specs/2026-12-17-sdbt-design.md`. Its database and
sync are live; the AI and reminders are **written but not installed** (`supabase/body/README.md`).

- The address decides the side: `#/body/...` is Body, everything else is Brain (`src/lib/workspace.ts`).
- `src/body/` is its own chunk. It must never import Brain's hooks or `lib/api.ts`, and Brain must never
  import Body's data. They share only the sign-in (`src/body/cloud.ts`), theme, shell and UI tokens.
- **Body data is local-first.** `src/body/store.tsx` saves each change to IndexedDB (Dexie) at once, per account.
  `sync.ts` then sends it to Body's own database (`VITE_BODY_API_URL`), where the newest edit wins.
  Settings also has a backup file. `src/body/types.ts` holds the stored shapes: add optional
  fields, never rename or repurpose one.
- Weeks run Monday to Sunday (`lib/week.ts`), unlike Brain's habit week. Any day counts toward the goal.
- Coaching is plain rules (`lib/coach.ts`), shown only in the weekly review. The AI only drafts workouts and
  meals, through `supabase/functions/body-ai` to the local model. There is no outside AI, ever.
- `data/exercises.ts` is the checked list; nothing else can be planned or suggested. Media comes from wger.
- The 3D body: `components/home/scene.ts` draws it; `scripts/body3d/build.mjs` rebuilds the models and
  `data/rings.json`. No floor, rings underfoot, skin grid or genitals (Steve's call). Its lats, abs, biceps
  and triceps are CC BY-SA, so the Credits page must keep its credit and download links.
- Muscle pictures (`public/body/muscles`) are renders of that body: rerun `scripts/body3d/icons.mjs` if its look changes.
- **Look and motion: use the `sdbt-look` skill before touching any Body screen.** One 3D body (`src/body/stage.tsx`) stands behind
  every screen; `shell.tsx` is Body's own frame. Each app keeps its own look and icon (`hooks/use-theme.ts`, `lib/app-icon.ts`, and the script in `index.html` that does the same before first paint). In light, the 3D body stands in a dark window (`WINDOW` in `stage.tsx`). All movement stops with reduced motion.
- Progress photos live in their own Dexie table, on the device only: never synced, never in the backup, not offered under 18.
- Body fat is an estimate, shown as a range and never for under-18s. Say "size change", never "muscle gained".
- Body's palette is the `[data-workspace='body']` block in `src/index.css`; `--holo-*` is the 3D body.

Steve's rule: **no feature may ever be lost**. `scripts/e2e/brain-features.mjs` and `scripts/compare/features.mjs` use every one; add new ones there.

Checks: `npm run test:rings`, `npm run test:body` (logic, plus the real schema in an in-memory Postgres), `npm run test:workspace`,
and `npm run test:e2e` (Chromium against a fake server with made-up data, never the live database). Codex's
sandbox can't start Chromium, so run the browser tests from the main session.

## Security model

- Every table has `user_id default auth.uid()` and row-level security limiting
  each row to its owner. `anon` has no table privileges at all.
- Public sign-ups are **disabled** on the Supabase project. Steve's account was
  created via the admin API. Sign-in is **password** (min length 10, enforced
  server-side) or an **email magic link** (`shouldCreateUser: false`).
- Auth emails (magic link, password reset) go out through **Resend** SMTP from
  `no-reply@notify.steveplancher.com`, sender name "SDSB".
- "Remember this device" (`src/lib/supabase.ts`) picks the session store:
  localStorage when ticked (default), sessionStorage when not. Sessions never
  expire server-side (`sessions_timebox` and inactivity timeout are 0).
- The secret/service key never goes in this repo or in Vercel env.

## Applying migrations

The database isn't exposed to the internet (only the API paths go through the
tunnel), and there is no Management API for a self-hosted stack. Apply SQL on
the server with `docker exec -i sdsb-db psql -U supabase_admin -d postgres`
(details in Steve's private notes, `~/Documents/supabase-migration-notes/`).
The server takes a full database dump to the NAS every night (7 kept).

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
- VAPID keys and `CRON_SECRET` live in the self-hosted stack's environment;
  the public key is also `VITE_VAPID_PUBLIC_KEY` in Vercel. The function runs
  from the stack's `volumes/functions/send-reminders/` folder (JWT check off),
  so deploying means copying `supabase/functions/send-reminders/index.ts` there
  and restarting the functions container. The cron job calls it over the
  stack's internal network.
- `public/sw.js` shows the push and opens `#/tasks/<id>` when it's tapped.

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

That bumps the version, tags the commit `vX.Y.Z`, pushes both, and publishes a
GitHub release listing the commits since the last one. Vercel deploys from the
push, so the number in Settings always matches what's live. The script refuses
to run with uncommitted changes or when main and origin/main differ.

**Checking a deploy landed:** the build time is baked in, so every build has a
different bundle hash — comparing the local hash to the live one no longer
works. Instead grep the live bundle for the commit:

```bash
curl -s https://sdsb.vercel.app/assets/$(curl -s https://sdsb.vercel.app |
  grep -oE 'index-[A-Za-z0-9_-]+\.js') | grep -c "$(git rev-parse --short=7 HEAD)"
```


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

The real target is a **native iOS app** (Expo + EAS, no Mac available). This web
app is the hosted version Steve uses meanwhile and the proving ground for the
data model.

Not built yet: per-habit detail views, weekly review, task due dates in the UI.

**Notes/linking is out of scope.** Despite the name, Steve dropped notes on
2026-09-19 — this is a todo and habit tracker. Don't re-propose it.
