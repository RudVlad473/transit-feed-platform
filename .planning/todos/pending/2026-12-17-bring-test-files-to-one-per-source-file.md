---
created: 2026-12-17T00:00:00.000Z
title: Bring the test files to one per source file (X-08, Phase 7)
area: tests
severity: maintainability
resolves_phase: 7
---

## Problem

There are more test files than the code calls for. The user, 2026-12-17: "i see us having too many test files, should
some of them be merged together to reflect the code 1-to-1 file wise?"

Seen in one folder only, `console-server`'s `adapter/inbound/kafka`: 3 source files, 6 test files.

- `VehicleReportHandlerDispatchTest` tests the same class as `VehicleReportHandlerTest`: merge it in as a `@Nested`
  group. It starts a Spring application and the other cases do not.
- `ReportIntakeTest` matches no class there; it checks the wiring of `config/ReportIntakeConfig`: move it beside that
  class, or delete what the library's tests already cover (not checked).
- `ReportIntakeIT` runs the whole intake against real Kafka: keep, it is named for its flow.

## Request

File this for Phase 7. The rule is not Java-specific: count every test folder of every service and library, in Java,
Python and TypeScript, against `X-08`
(`docs/engineering-practices/ENGINEERING_PREFERENCES.md`), then merge or move what breaks it. No case is lost: the
number of cases run before and after is the same, or each dropped one is named with the case that covers it.

Groups carry the split (`describe`, `@Nested`, a `Test…` class), so Phase 6's ban on nested types in Java tests must
keep allowing `@Nested`.
