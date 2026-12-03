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

Read as the stricter version sketched in the same session (an interpretation: the sketch's author had
advised against it until a second delivery path exists, and the user then asked for the refactor).

- A `PositionSink` port (`remember`, `publish`) that `VehiclePositionConsumer` depends on.
- The `SseEmitter` handling moved out of `stream/` into `web/` behind a second port.
- No `VehiclePositionPipeline` class and no `pipeline/` package: the path is one mapping and a hand-off.
- A rule in `ArchitectureTest` for the new direction, shown to fail on a violation.

The broadcaster's subscriber and slow-client handling is concurrent code. Read its body and tests before
planning the split; its cost has not been estimated from the source.
