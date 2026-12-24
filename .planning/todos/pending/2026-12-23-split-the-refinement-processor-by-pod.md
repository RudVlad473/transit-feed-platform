---
created: 2026-12-23T18:30:00Z
title: Split the refinement processor's folders by pod, each stratified inside
area: refinement-processor
severity: major
resolves_phase: 7
files:
  - services/refinement-processor/src/refinement_processor
  - services/refinement-processor/pyproject.toml
  - services/refinement-processor/Dockerfile
  - deploy/base/refinement-processor
---

## Problem

The package is split by layer first, so each of its three pods is scattered across `adapters/`, `application/` and `domain/`, and nothing marks where one ends. `__main__.py` holds the archive's supervision, `run_upkeep` in an adapter holds the upkeep's step order, one `Settings` makes the reader and the upkeep require Kafka addresses, and the import rules guard layers, not pods.

## Solution

Approved by the user on 2026-12-23, for Phase 7. The top level follows the running pods; one package and one image.

```text
refinement_processor/
  stream/                     pod refinement-processor: one process, one Spark JVM
    __main__.py               wiring
    spark session setup, query health and progress listeners (used by both jobs)
    live/                     cleaning use case and its adapters
    archive/                  archive use case, supervisor, history writer, loss listener
  history_reader/             pod history-reader, no JVM
    __main__.py  settings.py  health.py
    domain/  application/  adapters/inbound/  adapters/outbound/
  upkeep/                     pod history-upkeep
    __main__.py
    settings.py
    domain/retention.py
    application/keep_history_service.py   per table: the steps and their order
    application/ports.py
    adapters/inbound/arguments.py
    adapters/outbound/iceberg/step_runner.py and the six step .sql files
  shared/
    cleaning/rules.py
    history/                  table names; create (needs Spark) in its own file; create_history_tables.sql; store_settings.py
    spark/                    session.py, sql_query.py
    log_events.py
  tests/integration/          stays at the top: several cases cross pods
```

Inside `stream/`, `history_reader/` and `upkeep/` the hexagonal layer order stays. Unit tests move with their code.

Added by the user on 2026-12-24: split the integration harness too. `tests/integration/conftest.py` had 772 lines, about 285 of them the `Platform` driver class.

```text
tests/integration/
  conftest.py        fixtures only
  platform.py        the Platform driver
  containers.py      processor and history store containers, environment
  records.py         report and frame builders
  processor_http.py  health and metrics requests
  logged_events.py   log parsing
  checkpoints.py     checkpoint directory helpers
```

Consider moving the upkeep and snapshot methods out of `Platform`: they run separate containers and are not the two ends of the processor.

Import rules:

- `stream`, `history_reader` and `upkeep` never import each other.
- `shared` imports none of them.
- `shared/cleaning` imports no Spark, DuckDB or Kafka: today's rule on `domain/` covers this, so moving the file must not drop it.
- `history_reader` imports nothing from `shared/spark`.

Also: each pod gets its own settings, so only `stream` requires Kafka and the schema registry; the start commands change in the Dockerfile, the cronjob and the reader's deployment.

Before planning: check what the Constitution says about the service layout, and the `EP-01` override paths in `ENGINEERING_PREFERENCES.md`. The file placement was worked out from the tree of 2026-12-23, before plans 06-08 to 06-14 added to the reader.

Related: `2026-12-18-regroup-folders-after-phase-05-3.md`, `2026-12-12-simplify-the-refinement-processor-within-hexagonal.md`.
