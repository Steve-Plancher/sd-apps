# SDBT (Steve Digital Body Tracker): design

Status: approved by Steve on 2026-12-17.
Items marked **(my call)** were not decided by Steve and are easy to change.

## 1. Why, and what success looks like

SDBT is the health and training side of SDSB: same link, same login, its own look and data.
Steve's main hurdle is getting to the gym at all, and the first goal is the habit.

- **Success:** opening Body shows what to do, and a set is logged in one tap.
- **Failure:** logging feels like work, a bad day feels like a penalty, or health data leaks into Brain.
- **Not in this build:** bloodwork, lab PDFs, diagnosis, supplement advice, wearables, public
  sign-up, automatic sharing with a doctor, syncing with Brain or the agent vault.

## 2. Switching between Brain and Body

- Tapping the top-left logo flips the whole screen like a card: logo, colors, tabs and settings.
  The Brain logo stops being a link to Today; the Today tab does that.
- It is a real button for keyboards, labelled "Switch to Body" or "Switch to Brain".
- With reduced motion on, the change is instant. The page background is set before the flip, so
  no white flash.
- Body addresses start with `#/body/`. The Home Screen icon and Brain's reminders still open
  Brain. **(my call)**
- Brain's screens, data and behavior stay as they are. Body code loads only when needed.

**Look:** Manrope, copper `#93462E`, cream `#FBF1E6`, secondary `#B56D4D` (marks only; too light
for small text). Dark mode uses the palette in `branding/sdbt-v1/`. The 3D body is blue and red
on a dark panel in both modes.

## 3. Accounts and setup

- Steve and Steve's fiancée each have a login with their own Brain and Body. Public sign-up stays
  off; the second account is created by hand, with Steve's go-ahead.
- First-time setup is required: goal, weekly visits, age, height, gender, weight, and tape
  measurements (neck, waist, hips, chest, upper arm, wrist, thigh, calf). **(list is my call)**
  Asks for a birthday, not an age. Male or Female picks the 3D body; Other asks which one to show.
- **"How to measure" button** beside every tape measurement, in setup and in the Body tab. It opens
  a photo of the tape in place, the tape line drawn on the person's own 3D body, and 2 or 3 short
  steps. Closing it returns to the same field with nothing lost.
  - Photos: US Army Measurer's Handbook (NATICK/TR-11/017), one matching set for all eight.
  - They show men only, so the line on the female 3D body covers women. **(my call)**
  - Steps are rewritten in plain words for measuring alone or with help.
  - Waist follows the body-fat formula: at the navel for men, at the narrowest point for women.
- Tape measurements can be skipped until the 1st of next month. Every answer is kept on the device as it
  is typed, even if setup is closed halfway.
- Units are one choice: US (lb, ft, in) or metric (kg, cm).
- **Sharing:** visits and workouts can be shared only when both people turn it on, using a code.
  Either can stop it at any time. Body data, food, sleep and reasons are never shared.

## 4. The five tabs

### Home
- The 3D body, styled like `assets/sdbt-hologram-sample.png`. Drag to turn, pinch to zoom.
- Opens with today's workout lit: main muscles bright red, helping muscles darker red.
- A filter menu turns four layers on and off: **today's workout**, **measurement changes**,
  **estimated body fat**, **estimated lean mass**.
- Tapping a muscle lists its exercises, best-supported first.
- Below the body: visits this week and a Start Workout button.
- A plain list of muscles does the same job for screen readers, and a still picture appears if
  3D can't run.

### Training
- The next workout is always ready, since the goal is visits per week and not fixed days.
- One exercise at a time: name, muscles, planned sets and reps, last weight, reps and effort.
- **Done** logs the set with the filled-in numbers. Tap a number to change it. "Reps left" is
  optional. No timer.
- Inside the workout, **Short version** switches to 5 minutes moving, one leg press set and one
  chest press set. It counts as a visit. Full and short visits are counted separately.
- Every change saves on the phone at once, then syncs. Refreshing, switching sides or losing
  signal does not lose a workout.
- Routines can be edited. Past workouts can be corrected.
- **Starter plan:** 5-minute walk or bike, leg press 1×8, seated chest press 1×8, seated cable
  row 1×8, seated leg curl 1×10. Weights start blank, with a note to leave about four reps.
  Suggested days are Monday, Wednesday and Saturday 10 a.m.; any days count.
- **Week two** reuses week one's weights and offers one optional second set if week one felt good.

### Nutrition
- Describe a meal, photograph it, or both. The AI lists foods, portions, calories and protein.
- Nothing is saved until confirmed. Numbers are marked "estimate", and unknown ones "missing".
- Confirmed meals can be saved and logged again in one tap, even when the AI is offline.
- Meals can also be typed in by hand. **(my call)**
- Photos are shrunk on the phone, sent once for the estimate and never stored.
- Vitamins and supplements have a separate log with no advice.

### Body
- Quick sleep check-in (hours and how it felt), weight, and tape measurements.
- Each reading keeps its date, original unit and history, and can be corrected.
- Tape measurements are due on the 1st of each month. A card stays until they are updated.

### Progress
- One card per area, visits first: visits against goal, full and short counts, strength, weight,
  measurements, nutrition, sleep. Each opens its trend.
- Strength compares the same exercise and setup only: "135 lb × 5 to 145 lb × 5 at similar effort".
- Sparse data is labelled. A tape change is called a size change, never muscle gained.
- A short private summary for a doctor can be printed or copied. It is never sent automatically.

## 5. Weekly review and coaching

- The Body week runs Monday to Sunday. Brain's habit week still starts on Sunday. **(my call)**
- The review is ready Sunday evening. If the goal was missed, it asks why once: Tired, Work, Sick,
  Sore or Other, plus a note. It can be skipped. The next week starts fresh.
- Weight suggestions appear only here, and each one is accepted or declined:
  - All reps done with 3 or more left, on two visits in a row: the next small step up.
  - Planned reps missed on two visits in a row: hold or ease back.
  - Two weeks or more away: start lighter.
  - No effort logged: no increase is suggested.
- More sets or cardio are suggested only after several steady weeks. Returning after a missed
  week gets a warm welcome back.
- Plain rules make these decisions, not the AI. The exact numbers will be checked against the
  original papers before they are coded.

## 6. Exercises and workout generator

- **Source:** wger only. Of its 988 exercises, many are duplicates and 160 list no muscles, so the
  app uses a cleaned list with muscles filled in and evidence notes.
- **Showing an exercise, best first:** wger video, wger animation, fading between wger pictures,
  then written steps with the muscles lit. A "Watch how" button appears only with a video.
  On a computer, hovering plays it; on a phone, tapping does.
- Media is shrunk and hosted with the app, not loaded from wger.
- **Generator:** type a goal, and the local AI drafts a plan. The app rejects any exercise not on
  the list and any sets, reps or jumps outside safe limits. Then the person approves it.
- If the AI is offline, the app says so and asks to try later. Existing workouts are unaffected.
- A short safety check comes first; anyone with a flagged condition or pain is told to see a
  doctor before starting. **(my call)**

## 7. The 3D body

- **Base:** Open Anatomy 3D, male and female, with lats and abs added from Écorché. Tested on the
  male body: the lats line up after a 2 cm shift. The female lats need reshaping.
- Each body is trimmed to about 3 MB and loads only in Body. Target: smooth on Steve's iPhone.
- **Shape:** height, weight and tape measurements scale each body region within gentle limits.
  It is a likeness, not a scan.
- **Body fat:** estimated from height, waist and neck, plus hips for women (the US Navy method),
  shown as a range. Activity level is not used, because it does not reveal body fat.
- **Lean mass:** weight minus estimated fat, with a note that it includes bone and water. This
  replaces the brief's rule against showing muscle, at Steve's request.

## 8. Where things run

**Data: a second database, `body`, on the existing server**
- It has its own access service that cannot open Brain's database, and Brain's cannot open `body`.
- It accepts the same login. Every table is limited to its owner; signed-out visitors get nothing.
- Both databases share one server, so a server administrator can reach both.
- **Found during research:** the nightly backup copies only the main database. It must be changed
  to include `body`, and a restore tested, before real data goes in.
- Removing an account must also clear its `body` rows, because the two databases aren't linked.

**AI: the existing local model, `nemotron-3.5-bolt:e4b-64k`**
- The app calls a function on Steve's server, which checks the login and then calls the model. The
  model is never exposed to the internet, and there is no outside AI as a backup.
- It sleeps when idle and takes about 40 seconds to wake, so the app shows "Waking up the AI".
- It is listed as able to read images, but this is untested here. If meal photos are poor, photo
  logging waits and text logging still ships.
- Its graphics card has overheated under heavy testing, and five agents use it as a backup.
- The server's firewall must allow this one new connection.

**Reminders:** morning of a likely gym day and shortly before; the Sunday review; and the monthly
tape reminder at 7:30 a.m., before eating, repeated every three days until done.

## 9. Approaches considered

- **Data:** separate area in Brain's database (simpler, less separate); a whole second Supabase
  (most separate, more upkeep, harder shared login); **second database (Steve's pick)**.
- **Generator:** fixed rules; ready-made plans; **local AI with checks (Steve's pick)**.
- **3D body:** Écorché alone (best detail, male only); human-muscle-rig (can move, no female body
  mentioned); **Open Anatomy 3D plus Écorché muscles (Steve's pick)**.
- **Videos:** paid libraries; **wger (Steve's pick)**.

## 10. Build order

All five tabs launch together. Steve sees each stage locally first.

1. Logo switch, Body shell, colors and settings
2. Training with the starter plan, saving and history
3. Setup, Body tab and weekly goal
4. Home with the 3D body, exercise list and media
5. Progress and the Sunday review
6. AI: workout generator, then meals by text, then photos
7. Sharing and reminders
8. Server setup, backup and restore test, second account, launch

Stages 1 to 5 need no server changes. Each server change, push and release needs Steve's approval.

## 11. How it will be tested

- Made-up data only. Local testing never uses the live database.
- Two made-up users prove that neither can read the other's data, that sharing needs both, and that
  Body and Brain can't read each other.
- The switch both ways on phone and desktop, by keyboard and with reduced motion.
- A workout started, logged, refreshed, finished offline and synced, as both full and short.
- Coaching and body-fat math checked against worked examples.
- AI answers that are wrong, unsafe or late are handled without saving anything.
- Brain checked before and after for changes. Steve checks speed and feel on a real iPhone.

## 12. Credits the licenses require

Settings lists: wger and its authors (CC BY-SA), Open Anatomy 3D and BodyParts3D (CC BY 4.0), and
Écorché and Z-Anatomy (CC BY-SA 4.0), and the US Army Natick handbook for the measuring photos. It is
marked approved for public release with unlimited distribution, but a contractor helped write it and it
has no separate image license, so check again before SDBT is ever made public. The modified lats and abs must be offered under that same
license, so the credits page includes a download link. Steve's own code and data are not affected.
