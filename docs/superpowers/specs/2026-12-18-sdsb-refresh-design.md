# SDSB refresh

**Why:** SDBT's refresh worked, and SDSB should feel like the same modern app. **Must not:** lose a single
feature, change the database or API calls, or slow down opening the app.

**Approaches:** (1) the Body look with a 3D person in Brain: meaningless for tasks. (2) Restyle only: no stage,
so nothing that makes it SDSB's. (3) **Chosen:** Brain's own stage, the growth rings from its logo, drawn from
real habits in one small shader, so Brain still never loads three.js.

**Shared with Body:** frame, floating tab bar, glass, motion, sheets. **Kept:** Light, Dark and System; every
route; every word a screen reader hears; optimistic saving in `use-brain.ts`.

| Screen | The rings show | Leads with |
|---|---|---|
| Today | Today as the outer ring, a piece per habit, 13 days inside it | One sentence about today |
| Task | Step back | The task's title |
| Habits | A ring per habit, a piece per day this week | This week's rows |
| Habit | 26 weeks of that habit | The streak, huge |
| Insights | 13 or 52 weeks, every habit together | The completion rate, huge |
| Settings, history, sign-in | Step back (sign-in: an empty young tree) | The setting |

**Proof:** `scripts/e2e/brain.mjs` lists 44 features. The version before this passes 43; the one failure was a
real bug (a "didn't save" message that vanished), fixed here.
