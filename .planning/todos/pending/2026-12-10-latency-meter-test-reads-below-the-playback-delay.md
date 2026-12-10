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
