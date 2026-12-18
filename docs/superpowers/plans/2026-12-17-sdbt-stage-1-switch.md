# SDBT stage 1: logo switch and Body shell

**Goal:** Tapping the logo flips the whole app between Brain and an empty Body workspace.
**Spec:** `docs/superpowers/specs/2026-12-17-sdbt-design.md` (sections 2 and 4, build stage 1)
**Architecture:** The hash decides the workspace. Brain's data hooks stay alive once visited, but its
views render only when active. Body is a lazy chunk. The flip is a View Transition of the whole page.
**Method:** Native, in this session, on branch `body-stage-1`.

## Constraints
- Brain's screens, routes and data calls stay the same, except the logo, which becomes a button.
- No hex colors in components. Copper `#93462E`, cream `#FBF1E6`, `#B56D4D` for marks only.
- Tests use a fake local server, never the live database. No push, release or migration.

## Review focus
- Opening `#/body/...` directly: Body colors from the first paint, no Brain data requested.
- Back button after a switch: returns to the other side without getting stuck.
- Signed out on a Body address: the SDSB sign-in page with Brain colors.
- Double-tapping the logo: ends on one side, with no error.
- Forced Light or Dark: both workspaces follow it.

## Tasks
- [x] **1. Routes.** `src/lib/workspace.ts`: `type Workspace = 'brain' | 'body'`, `workspaceOf(hash)`,
  `useWorkspace()`. `src/body/router.ts`: `BodyRoute`, `parseBodyRoute(hash)`, `bodyHref`,
  `useBodyRoute()`. Unknown Body addresses go to Home. Test: `npm run test:workspace`.
- [x] **2. Look.** `SdbtMark`, `SdbtWordmark` from the approved paths; Body light and dark tokens under
  `:root[data-workspace='body']`; flip animation and its reduced-motion rule in `src/index.css`.
- [x] **3. Shell.** `AppShell` takes its tabs, logo and settings link from a config. The logo is a
  button labelled "Switch to Body" or "Switch to Brain". `src/lib/switch-workspace.ts` runs the flip.
- [x] **4. Workspaces.** `src/brain-workspace.tsx` holds what `SignedIn` did. `src/body/` gets the
  five tabs with honest "coming soon" text, and its own Settings (appearance, account, version).
- [x] **5. Browser test.** `npm run test:e2e`: fake server, phone and desktop sizes, tap and keyboard,
  reduced motion, deep link, back button, double tap, themes, Brain unchanged.
