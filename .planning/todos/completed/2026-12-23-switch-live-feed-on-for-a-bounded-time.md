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

## Result

2026-12-24 (quick-batch item 261223-s8y). The user allowed a script to write the flag on nonprod (2026-12-23).

- `mise run nonprod:live-feed on <minutes>` (1 to 1500) arms the off-timer on netcup-hsl, then turns the flag on.
- `mise run nonprod:live-feed off` turns the flag off now and removes the timer.

The live feed was never turned on while this was built, so these are unproven:

- A real `on`, from the write that Flipt accepts to the ingest naming HSL's broker.
- The timer turning a flag that is on to off.
- The line `on` ends with.

Not tried either: a server reboot with a timer armed. The first real use proves the rest in about five minutes: `mise run nonprod:live-feed on 2`, then after two minutes the ingest's newest `broker_selected` line names `mosquitto` again. Run it only when the user says so.
