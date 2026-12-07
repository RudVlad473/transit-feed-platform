---
created: 2026-12-08
title: Extract the event-time sweep window shared by RecentPositionsBuffer and HaltedVehiclesBuffer
area: console-server
files:
  - services/console-server/src/main/java/dev/transitfeed/console/application/RecentPositionsBuffer.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/HaltedVehiclesBuffer.java
---

## Problem

Both hold `newestSeenMillis`, `nextSweepMillis`, `anySeen` and the same "advance the newest event time, sweep once
per window" rule; only what the sweep removes differs.

## Solution

One small class each buffer holds (composition, not an interface), returning the cut-off when a sweep is due.
The user asked for it on 2026-12-08, after plan 04-11, which edits these files.
