---
name: sdsb-look
description: Use when designing, restyling or adding any screen, panel, animation or gesture on the Brain (SDSB) side of this app - Today, tasks, Habits, Insights, Settings, history or sign-in - or when a Brain screen looks flat, crowded, unreadable in light mode, or slow to use with one thumb.
---

# SDSB look: your habits are the growth rings

The growth rings from the logo stand behind every Brain screen, drawn from real data. Screens
don't contain them; they say what the rings mean and float glass panels over them. Same frame,
motion and rules as the Body side (`sdbt-look`); different stage, green instead of orange.

Steve's rules: **no feature may ever be lost**, quiet motion with a few big moments, plain words.

## Building a screen

1. **Cue the rings** with `useRings(useMemo(() => ({ ...dayRings(...), label, onPick }), [...]))` from
   `src/brain/stage.tsx`. `src/brain/rings.ts` turns ticks into rings: `dayRings` (today is the bark, a
   piece per habit), `weekRings` (a ring per habit, a piece per day), `weeksOf` (whole weeks).
   The label says in words what they show.
2. **Leave them room:** `<PageTitle window="tall|window">`. Without it they step back: right for forms.
   From 44rem (`split:`) they stand on the left, panels on the right. `sm:` isn't used for layout.
3. **Lead with one thing** in plain words or one large light number (`font-light`, 42-58 px, tracking -0.05em).
4. **Panels** are `glass rounded-[26px]`, one per group. Inside a panel: `bg-surface-2`, never more glass.
5. **Both themes.** Brain has Light, Dark and System. Use colour tokens only and look at both.
6. **Prove nothing was lost:** `node scripts/e2e/brain.mjs [words]` uses every feature. Add a line to
   `scripts/e2e/brain-features.mjs` for each new one. Look: `node scripts/compare/look-brain.mjs`.

## Pieces to use

| Need | Use |
|---|---|
| Choosing one of a few | `Segmented` (`components/ui/segmented.tsx`), `kind` tabs or radios |
| A panel over the page | `Sheet` (`components/ui/sheet.tsx`), closes by X, Escape, backdrop or dragging down |
| Ticking | `CheckCircle`; then `rings.pulse(ring, piece)` |
| Earned: every habit done, new longest streak | `rings.sweep()`. Nothing else sweeps |
| Something appears / a changing number | `PopIn` / `<Roll value format>` from `components/motion.tsx` |
| Cards, sheets, dragged rows landing | the `LAND` spring |
| Green (`accent`) | The main action, the open tab, what's done. Orange is only for streaks |

## What breaks

| Mistake | Instead |
|---|---|
| Fading a parent of glass (the blur pops in late) | Let `PageIn` stagger the panels; don't add your own page fade |
| A gesture with no button | The gesture calls the same function as a visible button |
| Vertical drag on a row (the page can't scroll) | Sideways only: `touch-pan-y`, decide after 8 px, capture the pointer, spring back |
| Redrawing React every frame | Motion values |
| A gap that takes touches | Mark it `data-gap` |
| Hover-only actions | Phones have no hover: show them, or put them on the item's own screen too |

Touch targets are at least 44 px. Everything moves only without reduced motion (`useReducedMotion`).
