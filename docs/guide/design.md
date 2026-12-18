# Design

## Stage and layout

SDSB shows growth rings drawn from habit activity. SDBT uses one 3D body to show workouts and measurements, with a still image when 3D is unavailable. Each screen tells its stage what to show and gives the view a text label.

On phones the stage sits behind the content and the tabs float at the bottom. At 44rem the stage sits to the left of the panels. Lead with one sentence or one number. Use Manrope and keep logging controls above the dock.

## Glass and colours

Use one `glass` panel for a group of rows. Use `glass-thick` for places such as the dock and sheets. Use `bg-surface-2` for a surface inside glass.

Use the tokens in [`src/index.css`](../../src/index.css). Brain uses green and Body uses ember. Body's 3D window stays dark in light mode. Check Light, Dark and System. The theme and app icon are separate choices for each workspace.

## Motion and controls

Keep everyday movement quiet. Use a ring pulse for a habit tick or a stage pulse for a logged set. Give larger moments, such as finishing a workout, more room. Honour reduced motion with a still version. Keep gestures tied to real buttons that also work with a keyboard.

Use the [SDSB look skill](../../.claude/skills/sdsb-look/SKILL.md) before changing Brain screens and the [SDBT look skill](../../.claude/skills/sdbt-look/SKILL.md) before changing Body screens.
