---
created: 2026-12-11T00:00:00.000Z
title: Reshape the refinement processor as pipes and filters (Phase 6)
area: refinement-processor
severity: maintainability
resolves_phase: 6
files:
  - services/refinement-processor/src/refinement_processor/
---

## Request

User, 2026-12-11: "i still feel like hexagonal architecture really doesnt work out very well for refinement
processor". Offered the pipes-and-filters preset for the processor and the ingest, the processor only, or no change:
"#2, but let's do it in a phase that adds historical endpoint, not here". So: the processor only, in Phase 6.
Phase 4.2 runs as planned.

## Problem

`decode_positions` and the encode side do no input or output, yet sit under `adapters/`. The ports are type aliases
over Spark's `DataFrame` and `StreamingQuery`. The order of the steps is one line inside the Kafka input adapter.

## Solution

Preset: `/home/andre/dev/custom-ai-skills/docs/reference/architecture-presets/pipes-and-filters/python.md`. The shape
shown to the user (file names as they stood on 2026-12-11; Phase 4.2 plans 12 to 14 add the `.sql` files after that):

- `__main__.py`: wiring, source to pipeline to sink.
- `pipeline/`: `pipeline.py` (the order of the steps), `decode.py` and its `.sql`, `discard_unreadable.py`,
  `apply_rules.py` (was `vehicle_cleaning_processor.py`), `cleaning_rules.py`, `encode.py` and its `.sql`,
  `confluent_wire.py`, `sql_query.py`.
- `adapters/inbound/`: `kafka_source.py`, `health_server.py`; the history endpoint, if the processor serves it.
- `adapters/outbound/`: `kafka_sink.py`, `schema_registry.py`, `drop_metrics.py`, `query_health.py`.
- `adapters/spark_session.py`, `models.py`, `settings.py`, `health.py`, `log.py`.
- `domain/`, `application/` and `ports/` go.

Two departures from the preset to record: `pipeline/` imports PySpark, and `apply_rules` keeps state per Vehicle.
`cleaning_rules.py` keeps an import contract that bars Spark (Phase 4.2 success criterion 8).

This replaces, for the processor, Phase 4.2's D-05 and D-06 (hexagonal preset), so the Constitution changes with it.
Phase 6 criterion 3 decides how the processor hands a range to `console-server`; whether the endpoint lives in the
processor is open until then.
