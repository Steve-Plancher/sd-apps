# Testing

Use made-up records and accounts. The browser harness builds against fake APIs and blocks requests outside the local test server and app.

| Command | Scope |
| --- | --- |
| `npm run lint` | Run oxlint. |
| `npm run build` | Check TypeScript and build the app and service worker into `dist/`. |
| `npm run test:recurrence` | 11 checks for repeat dates and times. |
| `npm run test:workspace` | 12 checks for workspace routes. |
| `npm run test:rings` | 7 checks for ring data and local dates, including a clock change. |
| `npm run test:body` | 354 checks across 13 scripts. Covers storage, migration, training, nutrition, measurements, progress, sync, reminders, AI input and output, and database rules. |
| `npm run test:e2e` | Five Chromium suites for the switch, Brain, Body, sync and offline opening. |

The [Body database checks](../../scripts/body/check-database.ts) apply the Body schema to an in-memory Postgres and check owner access, sharing, sync and other database behaviour. No database setup is needed for these checks.

The [browser harness](../../scripts/e2e/harness.mjs) uses Chromium. Set `CHROMIUM` to its executable if the default is unavailable. To run matching cases from the [48-case Brain feature list](../../scripts/e2e/brain-features.mjs), use `node scripts/e2e/brain.mjs` followed by words from the feature name. The separate [Body comparison](comparing-versions.md) covers 44 features across two builds.

For screen changes, check phone and wide layouts, both themes, keyboard access and reduced motion. Test installation and notification permission on the phone you intend to support.
