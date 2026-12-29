# Pulse by CatCSS

A local heartbeat monitor and a separate interactive demo. Early prototype for a single developer.

## Local workspace

Use Node.js 26 with built-in SQLite. From the repository root run `node server.mjs`, then open http://127.0.0.1:4317/ . No npm install is required.

Create a task, copy the PowerShell command into another terminal and send it after successful completion. POST to the same URL with /fail appended on explicit failure. Keep the URL private. Each signal restarts the interval. Until the first signal the interval starts at creation. A check turns Late at its deadline, Down after grace or immediately on failure, and Up on the next success.

The workspace reads status every two seconds. Status is computed from stored timestamps when requested. Missed deadlines are not saved as events. The database in .pulse/pulse.sqlite persists across restarts. The UI shows the last 36 received signals per task. Storage is not pruned yet.

Do not expose this service to a network. It binds to IPv4 loopback, has no accounts and trusts local processes. No background alerts, email, billing or production reliability guarantees. Do not rely on this prototype for critical jobs.

## Public demo

The static build excludes the local workspace, server and database. Open /index.html for the fictional dataset. This interface began as an independent exploration of the [Healthchecks dashboard](https://github.com/healthchecks/dashboard). No affiliation or API connection.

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

Run `node build.mjs` to generate the static preview. Use a clean dist directory. Deployment settings are in vercel.json.
Optional browser checks use the dependencies in tests/package.json. Run npm install in tests, install Playwright browsers and run npm test there.
