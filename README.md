# Pulse — a CatCSS dashboard for Healthchecks

Independent UI concept inspired by [Healthchecks](https://github.com/healthchecks/dashboard).
Open index.html in a modern browser. No installation, build, account or API key required.

The eight scheduled jobs, relative timestamps and last 36 results per job are fictional and static.
Success means successful runs divided by 36, not time-based uptime. The dashboard does not contact Healthchecks.
Select a project, filter by state, search a job or open the run history. Press Escape to close the dialog.

## Smoke test

- All projects should show 8 checks, 5 healthy, 2 failed and 1 paused.
- Select Production and Failed to find Invoice delivery.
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
End simulation restores the original fixture. Reloading clears the simulation. Only the theme preference is stored locally.

## Inspect a run

Choose 12, 24 or 36 runs in the overview. Hover or use the arrow keys on the chart.
Click, tap or press Enter to inspect that run. Home and End select the oldest and newest points.
Open a job or activity entry to browse its 36 runs and filter failures. Escape closes the drawer.
Durations, exit codes and messages are illustrative fixtures, not real logs.
