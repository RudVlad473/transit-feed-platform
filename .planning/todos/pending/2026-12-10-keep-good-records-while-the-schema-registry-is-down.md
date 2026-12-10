---
created: 2026-12-10T00:00:00.000Z
title: Keep good records while the Schema Registry refuses connections (Phase 5)
area: console-server
severity: major
resolves_phase: 5
files:
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/in/kafka/VehiclePositionConsumer.java
---

## Problem

`console-server` treats every `RecordDeserializationException` as a bad record and seeks past it, also when the cause
is the Schema Registry refusing connections, so good records are lost. Seen in plan 04-16: 7 records of the Clean
log on 2026-12-08 (`.planning/phases/04-live-map-hardening/deferred-items.md`).

The user put it in Phase 5 on 2026-12-10, when closing Phase 4.

## Solution

Not designed. A decode failure whose cause is the registry being unreachable is retried, not skipped, with a test
that fails on the current code.
