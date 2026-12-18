# Comparing Body versions

The original comparison used the v1.1.0 build and the offline prototype that led to v1.2.0. Both ran locally with the same made-up data. The prototype added Vite PWA, Dexie and Motion.

## What the comparison found

| Check | v1.1.0 | Offline prototype |
| --- | --- | --- |
| Open the app without a connection | Could only use a page that was already open | Reopened in 0.9 seconds in the recorded run |
| Refresh a workout offline | The app could not reopen | The workout resumed at the same step |
| Reconnect after logging a workout | Both sets synced | Both sets synced |
| Compressed JavaScript | 502.7 kB | 570.4 kB |
| Body feature checklist | 44 of 44 | 44 of 44 |

These are historical results from Chromium at phone size. The exercise videos still needed a connection. Real iPhone and Safari behaviour, device notification permission and connected AI were outside that comparison.

## Run the comparison

Place the older checkout in a sibling directory named `secondbrain-old`. Install the locked dependencies in each checkout. From the newer checkout, run `./compare.sh` to build and serve both with made-up records. Use `--no-build` to reuse the builds. The script prints both local URLs. Press Ctrl+C to stop the previews.

Run `node scripts/compare/features.mjs` to check 44 Body features, including what survives a reload. The script starts its own local servers. Set `NEW_DIST` to use a different newer build. Both builds should use the [comparison Vite config](../../scripts/compare/vite.config.ts) so they contain no live backend address.
