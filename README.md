# Pulse by CatCSS

Monitor scheduled jobs on your computer. Pulse has two isolated interfaces. The local workspace reads SQLite. The standalone demo always uses synthetic data.

## Start

Use Node.js 26 with built-in SQLite and Temporal. No package install is required to run the workspace.

    node server.mjs

Open http://127.0.0.1:4317/ in your browser. Keep this terminal running. Use Ctrl+C to stop.
For the interactive sample dashboard open http://127.0.0.1:4317/index.html or open index.html directly.

### Upgrading from PULSE-007

Stop the previous server. Keep the existing .pulse folder. The first launch makes a SQLite snapshot named .pulse/pulse.sqlite.before-011-* before altering the schema in a transaction. Legacy checks move to Personal with their identifiers, ping URLs, signals and deadlines intact. No sample records are inserted. Keep snapshots private. To roll back, stop the server, keep a separate copy of the newer database, restore the pre-upgrade snapshot as .pulse/pulse.sqlite and use the previous code. The old snapshot cannot include later changes.

## First check

1. Select New project or use Personal. Create a check with a 10 second interval and 5 second grace.
2. Copy the command and run it in a second PowerShell terminal. Only report success after your task completes successfully. Append /fail to the URL to record an explicit failure.
3. Wait ten seconds to see Late and another five for Down. Send a new success to recover. The dashboard refreshes about every 2.5 seconds while visible.
4. Open a row to edit, move, tag, pause or delete. A paused check rejects POSTs with 409 and keeps its history. Resume starts a fresh window in New. Schedule changes restart the timing window. Editing only a name, tags, project or grace preserves the existing deadline. Deleting a check permanently removes its signals after confirmation. Only empty custom projects can be deleted.

## Scheduling

- Fixed interval from creation, resume, schedule change or most recent signal. Range 5 seconds to 7 days. Grace is 0 to 86400 seconds.
- Daily or selected weekdays use the chosen wall clock time and time zone. The dashboard shows deadlines in the browser's local time.
- Numeric five-field cron uses minute, hour, day of month, month and day of week (0 or 7 is Sunday). Supports stars, steps, ranges and lists. Example: 0 9 * * 1-5. Restricted month-day and weekday fields use OR. No seconds, aliases, names, L, W or #. Nonexistent local times are skipped. Repeated local times run once at the earlier occurrence.
- Signals are accepted at any time unless paused. The next calendar deadline is the first matching minute strictly after the last signal. Explicit failure stays Down until success, a schedule reset or a pause/resume.

## Structure

- server.mjs serves the local workspace and routes the JSON and ping endpoints.
- backend/store.mjs manages schema migration, projects, tags, signals and status.
- backend/schedule.mjs validates schedules and calculates deadlines.
- app/ contains the live dashboard, views and forms. The chart counts received signals in 24 rolling hourly buckets. Activity and check history expose up to 36 recent signals. Missing deadlines do not create synthetic signals. There are no measured durations yet.
- index.html, pulse.js and pulse.css provide the demo. Shared theme and styles use CatCSS 2.2.0 under the MIT license (vendor/CatCSS-LICENSE). This project originated as an independent exploration of the Healthchecks dashboard.
- node build.mjs copies only the demo assets into dist. Use a clean dist folder. Vercel serves the static demo only.

## Boundaries

Single-user development prototype. No authentication, email, background alert worker, billing or data pruning. Computed states are read on demand. Do not expose the loopback server, database, snapshots or ping URLs. Do not rely on this prototype for critical tasks.

## Verification

    node tests/local.mjs
    node tests/migration.mjs

Optional browser tests use the dependencies in tests/package.json. Install them there, install Playwright Chromium and run node tests/workspace.cjs and node tests/smoke.cjs from the repository root. Tests use temporary databases.
