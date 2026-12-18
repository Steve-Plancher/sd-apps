# Job: SDBT logo pack, matched to SDSB

Write ONLY inside the current folder (`/home/steve/Work/secondbrain/branding/sdbt-v1/`).
You may read the rest of the repo. Do not change `source/`, `../v1/`, app code or git.

## Context
- SDBT (Steve Digital Body Tracker) is the sister side of SDSB in the same app.
- `source/SDBT-Growth-Rings.svg` is the approved mark (100x100 viewBox, transparent).
- `source/SDBT-logo-study-reference.png` is the visual reference. Look at it first.
- `../v1/final/` is the SDSB pack to match for sizes, naming and layout. Its SVG symbols
  are drawn rings-upside-down (a known bug); its PNG masters are correct. The correct
  SDSB vector is `/home/steve/Work/secondbrain/public/favicon.svg`.
- The SDSB and SDBT marks must look the same height when swapped in the app header.

## Rules for the mark
- Reuse the approved paths exactly. Only uniform scale, translation and the recolours
  below. Do not redraw, trace, simplify, or use image generation.
- Rings open to the right, as in the source. Keep round caps and joins.
- The outer ring (including stroke) spans y 9..91 in the source, centred on (48, 50).

## Colours
- Light: primary #93462E, secondary #B56D4D, background #FBF1E6, wordmark #2E211B.
- Dark: primary #E09A78, secondary #B8775A, background #1B1310, wordmark #FBF1E6.
- Mono: one solid colour, #2E211B for light backgrounds and #FBF1E6 for dark ones.

## Deliverables
1. `logos/sdbt-symbol-primary.svg`, `-dark.svg`, `-mono-light.svg`, `-mono-dark.svg`:
   viewBox 0 0 1024 1024, transparent. Outer ring exactly 766 units tall, its centre at
   (512, 512). This equals the ring height and centre in `public/favicon.svg`.
2. `logos/sdbt-symbol-primary.png`, 1024x1024 transparent. Outer ring 548 px tall and
   visually centred, as in `../v1/final/logos/sdsb-symbol-primary.png`.
3. `logos/sdbt-horizontal-{primary,dark}.svg` + primary PNG at 1600x520, and
   `logos/sdbt-stacked-{primary,dark}.svg` + primary PNG at 1100x1250. Match the ring
   height, text size, weight and spacing seen in the matching SDSB PNGs. Wordmark "SDBT"
   in Manrope (`/home/steve/Work/secondbrain/public/fonts/Manrope-Variable.ttf`).
   Convert the SVG text to outlines so it renders without the font installed.
4. `app-icons/sdbt-app-icon-{light,dark}-1024.png`: square, opaque RGB, no rounded
   corners, ring 548 px tall. Include the matching SVG sources.
5. `web/favicon.svg` (same geometry as item 1), `web/apple-touch-icon.png` (180x180),
   `web/icon-192.png`, `web/icon-512.png`: opaque light icon, same proportions as item 4.
6. `qa/header-compare.png`: the SDSB mark (`public/favicon.svg`) and the SDBT mark side by
   side at 24 px and 48 px, plus both enlarged 8x from the 24 px render, on light and
   dark backgrounds.
7. `README.md`: at most 25 lines. List the files, colours and how they were made.

## Check before finishing
Use `rsvg-convert` and `magick` (both installed). Confirm every PNG's size and whether it
has alpha, that every SVG is valid XML, and that the ring heights match the numbers above.
Look at the PNGs yourself.

End with a 3-line handback: what you made, files, blockers.
