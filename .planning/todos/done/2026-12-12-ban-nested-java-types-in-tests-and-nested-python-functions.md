---
created: 2026-12-12T00:00:00.000Z
title: Ban nested types in Java tests and nested functions in Python (Phase 6)
area: tooling
severity: maintainability
resolves_phase: 6
files:
  - services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java
  - services/hfp-feed-ingest/src/hfp_feed_ingest
  - services/refinement-processor/src/refinement_processor
  - scripts/feed
  - sgconfig.yml
---

## Python: functions inside functions

The user (2026-12-12): "update that todo to also ban embedded functions in python".

Counted that day over all 125 tracked Python files: 20 functions sit inside another function, in 10 files (the
ingest service, the refinement processor and the feed scripts, one of them a test). Most are MQTT and signal
callbacks that close over local state. 4 of the 20 are the `do_GET` and `log_message` methods of the `Handler`
class that each `health_server` defines inside a function; the Constitution's naming table lists that class.

Proposed, not the user's words: the ban covers services, scripts and tests; lambdas stay allowed; `Handler`
moves to the top level too. Enforce it with an `ast-grep` rule in the gate (the tool is already pinned), unless
ruff has a rule for it, and show the rule failing on a nested function first.

## Java: nested types in tests

### Problem

The nested type ban covers main code only. The user's decision of 2026-12-05 exempted test code
(`nestedType_inMainCode_failsTheBuild` checks `PRODUCTION_CLASSES`). On 2026-12-12 the user reversed that
exemption: "yeah let's ban them there too".

### Request

Extend the ArchUnit rule to test code and move each nested type it finds to its own file. Show the rule
failing on a nested record in a test before the moves.

Nested records found on 2026-12-12, by a search for records only (run the rule for classes, enums and
interfaces): `Step` in `RecentPositionsBufferPropertyTest`, `EventLog` in `VehicleReportConsumerIT`, `Frame` in
`testsupport/SseTestClient`.

Proposed, not the user's words: JUnit `@Nested` classes (used by the broadcaster tests) and anonymous classes
stay allowed. On 2026-12-17 the user asked for test files split "through nested groups" (`X-08`), so `@Nested` stays
allowed.

The test's name and `because` text say tests are exempt, and the Java preset in `custom-ai-skills` ("No nested
types") may say the same; check both.

## Resolution (plans 06-03 and 06-06, 2026-12-23)

Java test code is plan 06-03 (`ArchitectureTest.nestedType_inTestCode_failsTheBuild`); nested Python functions are plan
06-06 (the `ast-grep` rule `no-nested-function`). The Java preset in `custom-ai-skills` still exempts tests: it is in
another repository and was not edited.
