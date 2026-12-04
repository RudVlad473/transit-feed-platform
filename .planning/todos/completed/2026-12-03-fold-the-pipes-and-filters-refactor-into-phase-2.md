---
created: 2026-12-03T00:00:00.000Z
title: Fold the pipes and filters refactor of ingest and console-server into Phase 2
area: architecture
severity: minor
resolves_phase: 2
files:
  - services/hfp-feed-ingest/src/hfp_feed_ingest/ingest.py
  - services/hfp-feed-ingest/pyproject.toml
  - services/console-server/src/main/java/dev/transitfeed/console/stream/VehicleStreamBroadcaster.java
  - services/console-server/src/main/java/dev/transitfeed/console/kafka/VehiclePositionConsumer.java
  - services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java
---

## Request

User, 2026-12-03: "also fold that refactoring for python and java into phase 2 once you get to planning".
Phase 2 planning must include this work.

## Python (`hfp-feed-ingest`)

Target: the preset `/home/andre/dev/custom-ai-skills/docs/reference/architecture-presets/pipeline-python.md`.

- A `pipeline/` folder: `pipeline.py` (today's `ingest.py`), `accept.py`, `normalize.py`, `record.py`,
  `parsing/`.
- `pipeline/` imports no adapter and no MQTT or Kafka library, held by an `import-linter` contract that
  is shown to fail on a violation. Covers the todo "Hold the ingest layering rule with an import-linter
  contract"; its starting contract names the old flat layout.

## Java (`console-server`)

Target: the preset `/home/andre/dev/custom-ai-skills/docs/reference/architecture-presets/pipeline-java.md`.
The user, 2026-12-03: "we need to include that refactoring instead". It replaces the earlier scope (a
`PositionSink` port plus an `SseEmitter` split, with no `pipeline/` package).

- The preset's shape: `pipeline/` (the order and the filters), `adapters/`, `model/`, wiring in a Spring
  `@Configuration` class (Stack notes).
- `pipeline/` uses no adapter, transport, web or `org.springframework` type, held by the ArchUnit rule,
  shown to fail on a violation.
- The preset's "partly a pipeline" rule applies: the path from consumed record to hand-off is the
  pipeline; serving browsers and keeping subscribers is not forced into filters.

## Resolved

2026-12-04. The ingest half in plan 02-12, the `console-server` half in plans 02-13 and 02-14; where the Java
preset did not hold is listed in `02-14-SUMMARY.md`. The phase verification has not run yet.
