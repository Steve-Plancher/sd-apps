![SD APPS banner for Steve Digital Second Brain and Steve Digital Body Tracker](docs/images/sd-apps-banner.png)

SD APPS brings tasks, habits and insights together with training, nutrition, body measurements and progress in one installable web app.

[![Open the live SD APPS site](https://img.shields.io/badge/live-SD%20APPS-2f6f62)](https://sdsb.vercel.app)
[![Latest SD APPS release](https://img.shields.io/github/v/release/Steve-Plancher/sd-apps)](https://github.com/Steve-Plancher/sd-apps/releases/latest)
[![Repository checks](https://github.com/Steve-Plancher/sd-apps/actions/workflows/checks.yml/badge.svg)](https://github.com/Steve-Plancher/sd-apps/actions/workflows/checks.yml)

<p align="center">
  <img src="docs/images/demo.webp" width="320" alt="Short clip: three habits are ticked and the growth rings close, then the app flips to SDBT and two sets are swiped away for a new best">
</p>

| SDSB · Steve Digital Second Brain | SDBT · Steve Digital Body Tracker |
| --- | --- |
| <img src="docs/images/sdsb-phone-dark.png" width="270" alt="SDSB Today screen on a phone in dark mode"> | <img src="docs/images/sdbt-phone-dark.png" width="270" alt="SDBT Home screen on a phone in dark mode"> |
| Organise tasks with priorities, due times and repeats. | Follow a training routine and log sets as you go. |
| Tick habits and see your streaks. | Log meals, protein and supplements. |
| See trends in Insights and patterns on the consistency map. | Record sleep, weight and tape measurements. |
| Get task reminders on devices you enable. | Review workouts, strength trends and weekly progress. |

## Gallery

All images and the demo use made-up data.

<p>
  <img src="docs/images/sdsb-phone-light.png" width="230" alt="SDSB on a phone in light mode">
  <img src="docs/images/sdbt-phone-light.png" width="230" alt="SDBT on a phone in light mode">
  <img src="docs/images/sdbt-workout.png" width="230" alt="An SDBT workout with set logging controls">
</p>
<p>
  <img src="docs/images/sdsb-wide.png" width="420" alt="SDSB wide layout with growth rings beside the panels">
  <img src="docs/images/sdbt-wide.png" width="420" alt="SDBT wide layout with the 3D body beside the panels">
</p>

## How it fits together

Tap the logo to switch apps. Both use one codebase and sign-in. The live backend is a self-hosted Supabase behind a Cloudflare Tunnel.

```mermaid
flowchart LR
    App["SD APPS in your browser"] --> Auth["Shared sign-in"]
    App --> Brain["SDSB"]
    App --> Body["SDBT"]
    Brain --> BrainDB["Brain database"]
    Body --> Local["Body records on this device"]
    Local <--> BodyDB["Body database"]
```

## Privacy by design

- Each account owns its records. Row-level security controls access in both databases.
- Body saves to the device first, works offline and syncs when the connection returns.
- Progress photos never leave the device. Body excludes them from backups and sync.
- Body uses no outside AI. Optional meal and workout drafts use a self-hosted model.

## Built with

React, TypeScript, Vite and Tailwind CSS build the interface. Motion handles transitions and Three.js draws Body's 3D stage. Dexie stores Body records in IndexedDB. Workbox powers the service worker. Supabase provides auth and data, and Vercel hosts the web app.

## How quality is kept

- 11 recurrence checks, 12 workspace checks and 7 growth-ring checks.
- 354 Body checks across 13 scripts, including sync and the database rules in an in-memory Postgres.
- 48 SDSB browser feature cases and a 44-feature SDBT comparison. The browser suite also covers switching apps, Body workflows, sync and offline use with made-up data.

## Versions

One version covers both apps. Settings shows the version and build commit. Follow the [release notes](https://github.com/Steve-Plancher/sd-apps/releases) or the [changelog](CHANGELOG.md).

## Guides

[Architecture](docs/guide/architecture.md) · [Setup](docs/guide/setup.md) · [Data and privacy](docs/guide/data-and-privacy.md) · [Testing](docs/guide/testing.md) · [Releasing](docs/guide/releasing.md) · [Design](docs/guide/design.md) · [Troubleshooting](docs/guide/troubleshooting.md) · [Full index](docs/README.md)

## Licence and credits

Copyright © 2026 Steve Plancher. See the [licence](LICENSE) for terms and third-party licences. SDBT credits Open Anatomy 3D, BodyParts3D, MakeHuman, Écorché and Z-Anatomy for its models, wger and its contributors for exercise media, and the US Army Natick Measurer's Handbook for measuring photos. Both apps use Manrope under the [SIL Open Font License](public/fonts/Manrope-OFL.txt). See SDBT **Settings → Credits** for the model downloads and media attributions.
