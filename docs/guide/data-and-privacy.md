# Data and privacy

## What is stored

| Where | What's there |
| --- | --- |
| Supabase Auth | The account used by both apps. Remember this device keeps the session in local storage. Turning it off uses session storage. |
| SDSB database | Tasks and task notes, completion history, habits and their ticks, reminder settings and enabled devices. |
| SDBT on the device | A separate IndexedDB database for each account holds profile, routines, workouts, readings, sleep, meals, saved meals, supplements and reviews. Setup drafts stay in the browser. |
| SDBT database | When sync is enabled, a copy of the regular Body records. Sharing and reminder settings have their own tables. |
| SDBT photos | Progress photos sit in a separate IndexedDB table. The app resizes them and drops camera and location metadata. |

Both databases use row-level security. You sign in once, and the apps keep their records separate. Body can reopen offline once the built app and sign-in are saved on the device. Body syncs its regular records when the connection and sign-in are available.

Body Settings can download and restore a JSON backup of regular records. Photos and the sharing and reminder settings are outside that backup. Clearing the site's browser data erases device-only records and progress photos.

## What is shared

- Body workout sharing starts after one person makes a code and the other accepts it. Either can stop sharing. It shows finished workouts and logged sets. It keeps workout feelings, review answers, measurements, food and sleep private.
- Web Push delivers reminders to the devices you enable. SDSB task reminders include the task title.
- Body can copy or print a summary for a doctor at your request. You choose who receives it.

## What stays private

Progress photos stay on the device. They are excluded from sync, sharing and backups. Body offers them only to adults.

Optional AI drafts for workouts and meals use a self-hosted model. Body sends the contents of a draft request, including a meal photo if you attach one, to that service for the estimate. The app stores the meal entry after you confirm it. It does not store the meal photo. There is no outside AI service.
