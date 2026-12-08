---
created: 2026-12-08
title: Rename VehiclePositionConsumer and HistoryBacklogRead for the two topics they handle
area: console-server
files:
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumer.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/HistoryBacklogRead.java
---

## Problem

Since plan 04-19 both classes handle stop events as well as Clean positions, so their names are narrower than
what they do.

## Solution

Rename them, with their test classes and the Constitution's references, outside a running phase 4 plan.

Scheduled 2026-12-08: Phase 5 success criterion 7.
