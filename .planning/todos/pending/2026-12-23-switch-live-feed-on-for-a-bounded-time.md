---
created: 2026-12-23T17:30:00Z
title: Switch live-feed on for a bounded time, with an off-timer on the server
area: cluster
severity: minor
files:
  - scripts/cluster
---

## Problem

Live-feed trials used a script that set the flag and an off-timer on the server. It is deleted; only a session transcript holds it.

## Solution

`cluster.fish live-feed on <minutes>` and `off`, with the timer on the server so a dead session cannot leave nonprod on HSL's feed. Only worth building if more live-feed measurements are planned, and letting a script write the flag is the user's decision.

Source: `build/script-audit-2026-12-23.md`, candidate 5.
