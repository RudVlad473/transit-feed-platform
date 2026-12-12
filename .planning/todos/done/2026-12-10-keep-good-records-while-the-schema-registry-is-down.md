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

## Resolution (plan 05-02, 2026-12-12)

`VehicleReportConsumer.isRegistryUnreachable` is true when a cause in the chain is a `SocketException`,
`SocketTimeoutException`, `UnknownHostException` or a `RestClientException` with status 500 or above. Such a record
is read again at the same offset, after a wait that doubles up to the longest backoff. Every other undecodable record
is still skipped.

Held by `record_whileTheRegistryRefusesConnections_isPushedOnceItAnswers` (failed on the old code) and
`truncatedRecord_followedByAValidOne_isSkippedAndTheValidOneIsPushed` in `VehicleReportConsumerIT`, and by the
`isRegistryUnreachable` cases of `VehicleReportConsumerTest`.

Not covered: a registry answering 408 or 429 is skipped as before (the client drops the cause of a 429).
