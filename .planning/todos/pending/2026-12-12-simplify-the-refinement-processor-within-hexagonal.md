---
created: 2026-12-12T00:00:00.000Z
title: Simplify the refinement processor, staying hexagonal like the other services (Phase 6)
area: refinement-processor
severity: maintainability
resolves_phase: 6
files:
  - services/refinement-processor/src/refinement_processor/
  - services/hfp-feed-ingest/src/hfp_feed_ingest/
  - docs/engineering-practices/CONSTITUTION.md
---

## Request

User, 2026-12-12: "let's not actually drop hexagonal architecture, i want to stick with it so our services feel
[homogeneous] and clean". The user raised eight points, was given a verdict on each, and took all of them. This
replaces the pipes-and-filters todo of 2026-12-11. It stays in Phase 6 (user chose that over doing it before
Phase 5), so Phase 5's second query is built on the current shape and is reshaped with the rest.

## Verdicts

1. `health.py` moves to `adapters/health.py` in both Python services. `log.py` stays at the package root: the
   ingest's use case calls `log_event`.
2. The Spark session is built in `__main__.py`; `adapters/spark_session.py` goes.
3. Cleaning is two files: `domain/cleaning_rules.py` (the pure rules and the drop reasons, no Spark) and
   `application/clean_live_positions.py` (the per-Vehicle operator, the drop counts, the filter).
4. One inbound port; the use case calls the outbound write port itself, as `ingest_message` does.
5. and 8. Decode and encode are helpers inside `adapters/inbound/kafka_stream.py` and
   `adapters/outbound/kafka_stream.py`, with their `.sql` files beside them; `__main__` passes neither.
6. `load_cleaning_thresholds` becomes a method of `Settings`.
7. Python ports take the `Port` suffix, as the Java ones do, in both services; the Constitution's Python port row
   changes with it.

Names (user asked about the mismatch): `decode_positions`, `encode_clean_positions`, `write_clean_positions`.

## The processor after it

```text
__main__.py            wiring, including the Spark session
domain/                cleaning_rules.py
application/           clean_live_positions.py, ports/
adapters/              health.py, confluent_wire.py, sql_query.py
adapters/inbound/      kafka_stream.py + decode_positions.sql, health_server.py
adapters/outbound/     kafka_stream.py + encode_clean_records.sql, schema_registry.py,
                       drop_metrics.py, query_health.py
```
