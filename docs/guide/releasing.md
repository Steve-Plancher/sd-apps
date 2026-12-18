# Releasing SD APPS

SDSB and SDBT ship together. The version comes from `package.json`. The build adds the short commit and build date. Both apps show these details at the bottom of Settings.

1. Add user-facing entries to **Unreleased** in the [changelog](../../CHANGELOG.md). Use an `### SDSB`, `### SDBT` or `### SDSB and SDBT` heading for the app that changed, and a `Type:` line above it: `New features`, `Security`, `Fixes`, or several with commas. Write plain sentences: the app shows them in its What’s new window. An update with only `Fixes` doesn't open the window. `npm run check-version` refuses notes the app can't show.
2. Run the [checks](testing.md). Release from a clean `main` that is in sync with `origin/main`. Use a signed-in GitHub CLI so the script can publish the GitHub release.
3. Pick the bump. Use `npm run release` for a patch, `npm run release minor` for a feature release, or `npm run release major` for a breaking release.
4. If the release script leaves the entries under **Unreleased**, move them to a dated `## vX.Y.Z - YYYY-MM-DD` heading and keep **Unreleased** for the next version. Use the dated entry for the GitHub release notes.
5. Confirm the package and lockfile versions, newest changelog entry, tag and [latest GitHub release](https://github.com/Steve-Plancher/sd-apps/releases/latest) agree.

The [release script](../../scripts/release.sh) bumps the package version, tags the commit and pushes it. Vercel deploys from the production branch. After deployment, open Settings in both apps and compare the version and short commit with the release. Use the commit to verify the build because bundle hashes change with build time.
