# Job: review and improve SDBT code another session wrote
Follow `docs/briefs/sdbt/common.md`, except its list of files you may write. You have a share of the code below.
The spec is `docs/superpowers/specs/2026-12-17-sdbt-design.md`.

- Look for real bugs first: lost or double-counted data, wrong dates around midnight, Monday and month ends, unit
  mix-ups, stale state, a failed save shown as success, races between two tabs or a sync, screens that break on old or
  partial records, accessibility gaps, and anything the spec asks for that is missing.
- Prove each bug with a failing check in `scripts/body/` before fixing it, where logic allows.
- Then simplify: remove duplication and needless re-rendering, and use modern React 19, CSS and browser features that
  Safari 16.4+ supports when they make the code smaller or clearer. Keep the look and every behavior in the spec.
- Keep stored data shapes, exported function names and route addresses. No new packages. No style-only churn.
- Change only your share. Put problems elsewhere in the handback.
- Already decided, so leave alone: local-first saving in localStorage, one `records` table, tap to switch sides, no
  floor or grid under the 3D body, gender buttons, birthday, one units choice, Home in the middle of the tab bar.
- Handback: each bug fixed (one line: what broke, for whom), improvements, files, and what needs a real browser check.
