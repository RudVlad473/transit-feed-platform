---
created: 2026-12-10T00:00:00.000Z
title: The latency meter test sometimes reads Received to screen below the 3 s playback delay
area: tests
severity: minor
files:
  - tests/browser/specs/scenario-map/feed-latency.spec.ts
  - services/console-client/src/pages/live-vehicles/lib/latency-window.ts
  - services/console-client/src/pages/live-vehicles/lib/clock-offset.ts
---

## Problem

On nonprod on 2026-12-10 the case failed 2 of 6 runs: "Received to screen" read 2.8 s and 2.5 s where it expects at
least 3 s. The other 4 passed. This machine's clock read 0.26 s behind the server's.

## Solution

Cause not investigated. A guess: the browser's estimate of the server's clock is off by up to about half a second
at times, so either the meter is wrong by that much or the test's bound has no room for it.

## Resolution (plan 04.2-30, 2026-12-11)

Cause: the clock guess was wrong. The meter is right and the test's assumption was wrong. The playhead follows the
newest Event time of any Vehicle and is set when the page loads, so a late report whose Event time the playhead
has already passed is counted at once, without the 3 s delay. On nonprod the first run after `nonprod:run` loads
the page while the backlog holds the warm-up report, newer than the case's reports: it read 2.3 s and 2.2 s in two
sessions (the later runs, loading after the previous run's reports had aged 20 s, read at least 3 s).

Two changes:

- A client unit test pins the mechanism: "counts a report the playhead has already passed without the playback
  delay" in `latency-window.test.ts`, with the real playhead. It fails against an expectation that adds the delay
  (Received 1 where 4 was expected), and a second case shows the report waits the delay when the playhead has not
  reached it.
- The browser case waits until the backlog's newest report is older than its reports (`Last data` above 16 s),
  then loads the page again, because the playhead is set at load: waiting without the second load was tried and
  failed on its first run (2.2 s). Also renamed `LATENESS_SECONDS` to `STAGE_AGE_AT_INGEST_SECONDS`: CONTEXT.md's
  Delay avoids "lateness" and its Late is a different thing; its Stage age is the gap named here.

After the change the case passed 6 of 6 on nonprod. The meter's text "both include the 3 s playback delay" is false
for a late report; that is left as it is, a product choice.
