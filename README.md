# Pulse — a CatCSS dashboard for Healthchecks

Independent UI concept inspired by [Healthchecks](https://github.com/healthchecks/dashboard).
Open index.html in a modern browser. No installation, build, account or API key required.

The eight scheduled jobs, relative timestamps and last 36 results per job are fictional and static.
Success means successful runs divided by 36, not time-based uptime. The dashboard does not contact Healthchecks.
Select a project, filter by state, search a job or open the run history. Press Escape to close the dialog.

## Smoke test

- All projects should show 8 checks, 4 Up, 1 Late, 2 Down and 1 Paused.
- Select Production and Down to find Invoice delivery.
- Open the check and verify 36 events, then close with Escape.
- Search for a missing job, reset filters and switch themes.
- Repeat on a narrow screen using a keyboard.

## Development

Edit pulse.js for fixtures and interactions, pulse.css for page-specific styling.
CatCSS 2.2.0 is bundled locally under the MIT license (vendor/CatCSS-LICENSE).
Keep real credentials out of this static site. This project is not affiliated with Healthchecks.

## Overview and simulation

Switch between Overview, Checks, Incidents and Activity. The project selector scopes every view.
Status cards and search narrow the job list. The chart shows illustrative durations in seconds for the selected job.
Red dots indicate failed runs. Select Simulate failure to change the latest result of a healthy job within the current project.
Recover check adds a successful retry and keeps the failed run in the history. Reset demo restores the original data.
The overview separates open failures from late checks within grace. Sort checks by priority, name, last ping or lowest success. Reloading clears the simulation. Only the theme preference is stored locally.

## Inspect a run

Choose 12, 24 or 36 runs in the overview. Hover or use the arrow keys on the chart.
Click, tap or press Enter to inspect that run. Home and End select the oldest and newest points.
Open a job or activity entry to browse its 36 runs and filter failures. Escape closes the drawer.
Durations, exit codes and messages are illustrative fixtures, not real logs.

## Quick search and status cards

Use Search or Ctrl+K (Cmd+K on macOS) to find jobs across all projects by name, project or status.
Use the arrow keys and Enter to open a result. Escape closes the dialog.
Each status ring shows the proportion of checks in the selected project, independent of the job search.
The incident list shows consecutive failures ending with the most recent run.

The green check symbol is a custom illustration for this independent demo. The sample includes a late ping within its grace period and explicit failures. It does not implement the full Healthchecks state machine.

## Static preview

Run `node build.mjs` from the repository root. Start with a clean dist directory.
The build copies only the demo assets and bundled CatCSS license. No application server or runtime package installation is required.
The Vercel configuration serves dist. Preview metadata uses Vercel's deployment host when available.
The page requests no indexing and identifies itself as an independent demo. Anyone with access to the page can view its sample data.
Do not add real credentials. The demo's Content Security Policy explicitly disables API requests.

## Optional browser tests

Run from the root with Node.js and npm. The tests start a temporary loopback server and use the deployment headers.

    npm.cmd --prefix tests install
    npm.cmd --prefix tests exec -- playwright install chromium firefox webkit
    npm.cmd --prefix tests test

In PowerShell, set `$env:BROWSER = "webkit"` or `$env:BROWSER = "firefox"` to test another engine.
Remove the variable to use Chromium. The tests check key interactions, layout, unexpected network calls and axe results.
Entries in review need human inspection. Automated checks cannot certify accessibility.

## Theme and scope

Light mode is the default even on devices configured for dark mode. The theme button saves a per-origin preference where local storage is available.
The public demo is deliberately disconnected. Its execution data must not be mixed with real checks.
The [Management API v3](https://healthchecks.io/docs/api/) read-only key permits listing checks, check details, state changes and badges.
State changes are not a run history. The [Healthchecks documentation](https://healthchecks.io/docs/) is the reference for schedules, teams, signals and integrations.
