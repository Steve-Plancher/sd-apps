# SDBT: today's stack against an upgraded one

Built and measured on 2026-12-18, on this laptop only. Nothing was pushed, deployed or sent to a live service.

| | OLD | NEW |
|---|---|---|
| Folder | `../secondbrain-old` | `../secondbrain-new` |
| Code | `main` at 55df9c7, not one line changed | branch `concept/body-new-stack` |
| Address | http://localhost:4101/#/body/home | http://localhost:4102/#/body/home |
| Added | | vite-plugin-pwa 2.0, Dexie 4.4, Motion 15.0 |

Run `./compare.sh` to build and serve both, and Ctrl+C to stop both.

## Short answer

| Library | Keep? | Why |
|---|---|---|
| **vite-plugin-pwa** | **Keep** | The one change you'd notice: the app opens with no signal in under a second. Today it doesn't open at all. It adds nothing to load time. |
| **Dexie** | **Drop for now** | It works and your data copies over safely, but you gain nothing yet. Every save became a wait, 12 screens had to change, and it adds 33 kB. At three workouts a week and three meals a day, today's storage lasts about 6 years. Worth it sooner if Body ever stores photos. |
| **Motion** | **Drop** | It looks the same as today, as intended. It adds 40 kB to do what about 60 lines of CSS already do. Worth it only for things CSS can't do well, such as dragging or cards that rearrange. |

The offline part doesn't need the other two. It is `src/sw.ts`, the plugin in `vite.config.ts`, and small edits to
`src/lib/push.ts`, `src/hooks/use-auth.ts` and `src/lib/supabase.ts`.

## No network

| | OLD | NEW |
|---|---|---|
| Reopen the app | no | yes, in 0.9 s |
| Log a workout | Only if the app was already open | yes |
| Refresh during the workout | no, the app does not open | yes |
| Reconnect: the workout syncs | yes, both sets | yes, both sets |

Also tested in NEW: the 3D body, Progress and Brain open offline; Wi-Fi with no internet; an expired sign-in; a signal lost
before the app was stored. Exercise videos still need a connection, as today (25 MB).

## Speed and size

Chromium slowed to about a good 4G signal and a phone four times slower than this laptop. Middle of 15 rounds, taking turns.

| | OLD | NEW |
|---|---|---|
| Brain, first visit | 1.06 s | 1.05 s |
| Brain, next visit | 0.72 s | 0.70 s |
| Body, first visit | 1.61 s | 1.71 s |
| Body, next visit | 1.46 s | 1.54 s |
| Tap Done to the next exercise | about 0.03 s | about 0.07 s |
| All JavaScript, compressed | 502.7 kB | 570.4 kB |
| Body's own code, compressed | 61.4 kB | 128.7 kB |
| Service worker, compressed | 0.6 kB | 7.5 kB |
| Kept on the phone for offline use | nothing | 4.6 MB, fetched after the app has loaded |

## Does it look the same?

99 pictures of each version at iPhone size: every Body screen in light and dark, the pop-ups, setup, a full workout, and
Brain. 87 were identical. Nine differed by less than one pixel. The other three were the 3D body as it stops turning
(twice) and a paused video frame; running it again changes which pixels differ.

Movement was sampled frame by frame. The tab slide was within 0.23 px of OLD, the sheet within 0.2 px, and the tab icon matched.
With reduced motion on, nothing moves in either.

## Tests

| | OLD | NEW |
|---|---|---|
| Build and types | pass | pass |
| Lint | no errors, 16 warnings | no errors, 19 warnings, the extra ones about hot reload while developing |
| Logic checks | 314 pass | 334 pass |
| Address and repeat-task checks | 23 pass | 23 pass |
| Browser checks | 82 pass | 101 pass |
| Feature checklist below | 44 of 44 | 44 of 44 |

New in NEW: the data copy (`scripts/body/check-copy.ts`), and offline opening, app updates and reminders
(`scripts/e2e/offline.mjs`). Three existing tests had to change because they looked inside the old storage or watched for a
CSS animation by name. They check the same things.

**Live backend:** neither version contacted it. Both builds contain no live address, the browser refused any address but
the page's own, and every request was recorded: only `localhost`.

## Choices made

- **App updates.** The plugin's automatic mode reloads the page and can lose a half-typed form, and its other mode needs a
  new button. So with a connection the newest version opens, as today, and the offline copy is then replaced. An
  already open page is never reloaded.
- **Expired sign-in with no network.** Sign-ins last an hour and need a connection to renew, so NEW opens with the last
  signed-in person's data already on the phone. The server still refuses an expired sign-in.
- **Data copy.** Read from the old storage, never changed or deleted. It is all or nothing, and the newer copy of each record
  wins, so going back to OLD and returning loses nothing. One database per account.
- **Dexie's React hook isn't used.** It starts empty, which would flash the setup screen. The store uses Dexie's live queries instead.
- **The logo flip stays in CSS,** because Brain shares it. So do colour changes on buttons.
- **The made-up sign-in** is added by `scripts/compare/server.mjs` as it sends the page. Neither app contains a bypass.

## Not covered

- **A real iPhone, or Safari.** Everything ran in Chromium at iPhone size. Try both links on your phone.
- **The meal and workout AI while connected,** because it is off in the live app too. Its logic tests pass.
- **Turning on reminders on a real device.** Arrival and the link in a reminder were tested.
- **Four moderate security notices** in NEW, in tools the offline plugin uses to build. None are in the app itself.
- **`npm run dev` has no service worker** in NEW, so reminders and offline can only be tried in a build.

## On your iPhone

Both need to be running, and Tailscale on. This is private to your own Tailscale network.

```bash
tailscale serve --bg --https=8441 http://127.0.0.1:4101 && tailscale serve --bg --https=8442 http://127.0.0.1:4102
```

- OLD: https://omarchy-dell.tail6d40fd.ts.net:8441/#/body/home
- NEW: https://omarchy-dell.tail6d40fd.ts.net:8442/#/body/home

To stop: `tailscale serve --https=8441 off && tailscale serve --https=8442 off`

## Remove it all

Press Ctrl+C in the "OLD vs NEW" tab first. Then:

```bash
cd ~/Work/secondbrain
git worktree remove --force ../secondbrain-old
git worktree remove --force ../secondbrain-new
git branch -D concept/body-new-stack
```

Your main folder isn't touched. On the phone, delete any Home Screen icons you made for these.

## Every feature, used in both

`node scripts/compare/features.mjs` does each of these as a person would and reloads to check what was saved.

| Area | Feature | OLD | NEW |
|---|---|---|---|
| Whole app | Logo flips between Brain and Body | works | works |
| Whole app | Five tabs, and settings from the gear | works | works |
| Whole app | Back button, and opening a link to any screen | works | works |
| Home | 3D body turns: drag, Front and Back | works | works |
| Home | Tapping a muscle on the 3D body opens it | works | works |
| Home | Four layers, remembered | works | works |
| Home | Measurement changes, lean mass | works | works |
| Home | Muscle list: exercises, video, written steps, pictures | works | works |
| Home | Start or continue workout, visits this week | works | works |
| Training | Last weight, reps and effort filled in; plus and minus | works | works |
| Training | Log sets, finish, "That counts" | works | works |
| Training | Short version and back to full | works | works |
| Training | Skip, jump to any step, undo, edit and extra sets | works | works |
| Training | Refresh lands on the same step | works | works |
| Training | Finish early, keep or discard a visit | works | works |
| Training | How to do it, and Watch how | works | works |
| Training | Full and short visit counts, link to history | works | works |
| Training | Edit routine: name, sets, reps, order, add, remove | works | works |
| Training | Edit the short version, restore the starter plan | works | works |
| Nutrition | Day totals, missing values, past days | works | works |
| Nutrition | Enter a meal by hand, with several foods | works | works |
| Nutrition | Edit and delete a meal | works | works |
| Nutrition | Saved meals: save, log in one tap, rename, remove | works | works |
| Nutrition | Supplements: log, and add again | works | works |
| Nutrition | Note while the AI is off (the photo button shows once it is on) | works | works |
| Body | Sleep: log, edit, delete | works | works |
| Body | Weight: log in lb or kg, edit, delete | works | works |
| Body | Tape: eight sites, odd-value question, How to measure | works | works |
| Body | Body-fat range and how it is worked out | works | works |
| Body | Edit goal, visits, units, birthday and height | works | works |
| Progress | Weekly review: reason, note, accept a weight | works | works |
| Progress | Weekly review: skip, keep the same | works | works |
| Progress | Trends for visits, strength, weight, tape, fat, food, sleep | works | works |
| Progress | History: change date, type, feel and sets | works | works |
| Progress | History: delete asks first | works | works |
| Progress | Doctor summary: dates, copy, print | works | works |
| Settings | Backup: download, then restore on another device | works | works |
| Settings | Light, Dark and System | works | works |
| Settings | Sharing: make a code, accept, see workouts, stop | works | works |
| Settings | Reminders section, where the data is, credits, version | works | works |
| Settings | Build a workout, and its note while the AI is off | works | works |
| Settings | Sign out | works | works |
| Setup | Required answers, safety check, skip tape, kept if closed | works | works |
| Setup | Under 18: parent note, no body-fat numbers | works | works |
