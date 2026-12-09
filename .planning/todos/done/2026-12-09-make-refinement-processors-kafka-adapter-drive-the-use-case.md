---
created: 2026-12-09T00:00:00.000Z
title: Make refinement-processor's Kafka adapter drive the use case (phase 4)
area: services
severity: maintainability
files:
  - services/refinement-processor/src/refinement_processor/__main__.py
  - services/refinement-processor/src/refinement_processor/application/clean_live_positions.py
  - services/refinement-processor/src/refinement_processor/application/ports/inbound.py
  - services/refinement-processor/src/refinement_processor/application/ports/outbound.py
  - services/refinement-processor/src/refinement_processor/adapters/inbound/kafka_stream.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/kafka_stream.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/drop_metrics.py
  - services/refinement-processor/src/refinement_processor/tests/test_cleaning_integration.py
  - services/refinement-processor/src/refinement_processor/tests/test_drop_metrics_integration.py
  - services/refinement-processor/pyproject.toml
  - docs/engineering-practices/CONSTITUTION.md
  - services/refinement-processor/README.md
---

## Problem

The user (2026-12-09): `refinement-processor` "doesn't really fit hexagonal architecture right now, it poorly follows
it": the "inbound" Kafka adapter is not truly inbound. Read from the code that day:

- `adapters/inbound/kafka_stream.py` has one function, `read_raw_records(spark, settings)`, which returns a DataFrame and
  starts nothing. `__main__.py` wraps it in a lambda and passes it to `start_cleaning` as `ReadPositions`.
- `application/clean_live_positions.py::start_cleaning(read, write, thresholds)` calls it and starts the query. Control
  runs from the application to the adapter, which is the driven (outbound) direction, the same shape as
  `write_clean_records`. By the test "an inbound adapter calls the application through an inbound port", only the health
  server in `adapters/inbound/` is inbound.
- `import-linter-refinement-processor` keeps its 5 contracts (layers, independent adapters, inbound imports no outbound,
  outbound imports no inbound, the core imports no transport library), so the dependency direction is already enforced.
  What no contract sees is who starts the query.

The user's view (2026-12-09): a Kafka consumer is inbound because Kafka tells the application a new event arrived; they
said it may be opinion. Kafka consumers poll the broker, so "push" holds at the framework level (a listener calls the
handler), not at the wire. Both readings agree once the call direction is flipped.

## Solution

Decided 2026-12-09 (user: "write the todo and let's make it a part of phase 4"). Layout agreed in the conversation,
plain function injection, no DI container:

1. The use case becomes a pure transform: `clean_live_positions(frame, thresholds) -> DataFrame`. It starts no query and
   returns nothing Kafka-shaped. The inbound port is its signature, `CleanPositions = Callable[[DataFrame], DataFrame]`
   in `application/ports/inbound.py`; `WritePositions` stays in `ports/outbound.py`.
2. The Kafka adapter in `adapters/inbound/` becomes the driver: `run(spark, settings, clean, write) -> StreamingQuery`
   reads and decodes the topic, calls `clean`, passes the result to `write` and starts the query. It owns the query's
   lifecycle and takes the use case and the outbound port as arguments.
3. `__main__` is the only place that wires: it builds `clean = partial(clean_live_positions, thresholds=...)` and the
   writer, then calls `run`.
4. The Spark source is unchanged (the built-in `readStream.format("kafka")`), so Spark's checkpointing and offsets stay.

Open when planned (not decided):

- `DropMetrics` (a streaming-query listener in `adapters/outbound/drop_metrics.py`) attaches to the query, which the
  adapter now creates; decide where it is registered.
- The Constitution (layering rule, line about `refinement-processor`'s application importing PySpark) and the service
  README must describe the new direction; `rushmore update` if the layering rule changes.
- The core still takes and returns a DataFrame, so it still imports PySpark (phase 4 D-14); this todo does not change that.
- Effort was not measured: `start_cleaning`'s tests and the integration tests move.
- Whether `ingest` (`hfp-feed-ingest`) has the same shape was not checked.

Tests: pin the new call direction with a test that fails on the old shape (an application module that starts a query, or
an inbound adapter that returns a frame without calling `clean`), and run it against the unchanged code first.

## Closed 2026-12-09 (plan 04-23)

Done in commit `268a0de`: the use case is `clean_live_positions(frame, thresholds) -> DataFrame`, the Kafka
adapter's `run` drives it, `__main__` only wires, and the ast-grep rule `use-case-starts-no-query` holds the
direction. The rule reported `application/clean_live_positions.py` (the `StreamingQuery` import and return type) on
the unchanged tree and reports nothing now. Its second shape (an adapter that returns a frame without calling
`clean`) is not pinned by a rule; `run` takes `clean` as an argument, and that was not tested by removing it.

Two departures from the text above, both forced by the tree:

- `run` takes the decoder: `run(spark, settings, decode, clean, write)`. The import-linter contract "adapters are
  independent" forbids the Kafka adapter importing `confluent_avro`, so `__main__` builds
  `partial(decode_positions, raw=raw)`.
- `WritePositions` still returns the started query (Spark starts a streaming query on its writer), so `run` returns
  what `write` returns and `__main__` keeps the SIGTERM wait and `stop`.

The open items:

- DropMetrics: stays in `__main__`, `spark.streams.addListener(...)` on the session's query manager before `run`; it
  never attached to a query object.
- Constitution and README: rewritten in plan 04-23, task 2; `rushmore update` found only Section 1 affected.
- PySpark in the core: unchanged (phase 4 D-14).
- Effort: no test called the old functions, so no test moved; the integration tests were the net for the refactor.
- `hfp-feed-ingest`: its inbound adapter already drives its use case; nothing to change.
