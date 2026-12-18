---
name: sdbt-look
description: Use when designing, restyling or adding any screen, panel, animation or gesture on the Body (SDBT) side of this app, or when a Body screen looks flat, crowded, hard to read over the 3D body, janky on a phone, or awkward to use one-handed mid-workout.
---

# SDBT look: the body is the stage

One 3D body stands behind every Body screen. Screens don't contain it; they tell it what to
show and float glass panels over it. If a new screen would look the same with the body
removed, it isn't finished.

Steve chose: body as the stage, dark by default, drag-and-swipe logging, quiet motion with a few
big moments, one line for today on Home, and **no feature may ever be lost**.

## Building a screen

1. **Cue the body.** `useCue(useMemo(() => ({ focus, highlight, rings, label }), [...]))` from
   `src/body/stage.tsx`. `focus` takes `'body'`, `'torso'`, a muscle or a tape site. The camera
   picks front or back by itself. The label says in words what the body shows.
2. **Leave it room.** `<PageTitle window="window|tall|workout">` from `src/body/shell.tsx` gives it
   the top of a phone's screen. Without `window` the body steps back into the dark: right for
   forms and lists. From 44rem (`split:`) the body stands on the left and panels on the right.
3. **Lead with one thing** in plain words or one large light number. Everything else is below it.
4. **Panels:** `glass rounded-[26px]`. One panel per group of rows, not one per row.
5. **Prove nothing was lost.** `node scripts/compare/features.mjs` uses every feature in the old and
   new versions (`NEW_DIST=<dist>` picks the build). Add a line there for each new feature. Reading
   the code isn't enough: it missed three losses that this found.
6. **Look at it** on a phone and at 779 px wide:
   `node scripts/compare/look.mjs <dist> <folder> phone|wide [screen ...]`

## Quick reference

| Need | Use |
|---|---|
| Panel / sheet, dock, card on a stack | `glass` / `glass-thick` |
| Ember orange (`accent`) | The main action, the open tab, what's done. Nothing decorative |
| Graphite, never brown, behind glass | Brown muddies the body's blue; orange is its opposite, so both glow |
| Light panels | Tokens are redefined inside `.glass`, so use tokens and they just work. Words beside a panel stay light |
| Red, ember, blue on the body | In this workout, trained in the last 3 days, at rest |
| Big numbers | 34-58 px, `font-light`, tracking -0.05em; unit small beside it or in the label |
| Titles | `PageTitle`, `SectionLabel`. Sentence case, no small-caps labels |
| Landing (cards, sheets, dials) | `LAND` spring from `motion.tsx` |
| Page entrance | `PageIn` already staggers the panels |
| A changing number | `<Roll value format>` |
| A set is logged | `stage.pulse(muscles)` |
| Earned: new best, visit finished, weekly goal | `stage.sweep()`, `stage.sweep(true)` adds a turn |
| Device-only data (photos) | Its own Dexie table, never `records`, which sync and back up |

## What breaks

| Mistake | What happens | Instead |
|---|---|---|
| Fading a parent of glass | Blur switches off, then pops in | Fade each panel itself, as `PageIn` does |
| Glass inside glass | The inner panel has nothing to blur | `bg-surface-2` inside |
| A gap that takes touches | The body can't be turned | Mark it `data-gap` |
| Gesture with no button | Keyboard, screen reader and tired hands are stuck | The gesture presses the real button: `SwipeCard` submits the form |
| Two directions in one spot | Dial and card fight | First 7-9 px decide: up/down is the dial, sideways the card |
| Redrawing React on every frame | Stutter on phones | Motion values or a CSS variable |
| Things flying past the edge | The page wobbles sideways | Keep the shell's `overflow-x-clip` |
| Logging controls under the tab bar | Thumb can't reach Done | Everything for a set fits above the dock at 390 x 844 |

Every movement needs a still version (`useReducedMotion`). Never say a muscle "recovered" or was
"gained": say when it was trained, and "size change". Photos are not offered under 18.

## Where this comes from

Patterns seen across the apps, and what SDBT does with them. Sources: [research.md](research.md).
