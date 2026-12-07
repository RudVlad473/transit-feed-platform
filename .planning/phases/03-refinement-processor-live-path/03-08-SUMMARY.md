---
phase: 03-refinement-processor-live-path
plan: 08
subsystem: refinement-processor
tags: [pyspark, transformWithState, structured-streaming, confluent-avro, hexagonal, import-linter, testcontainers]
requires:
  - phase: 03-refinement-processor-live-path
    provides: plan 06 (Clean schema, topic, subject), plan 07 (decide, settings, thresholds), plan 05 (hexagonal layout, ast-grep bans)
provides:
  - "the streaming job: raw event log to Clean event log, one Spark query, per-Vehicle state in RocksDB held by the checkpoint"
  - "domain/vehicle_cleaning_processor.py: VehicleCleaningProcessor, clean_positions, state last_kept"
  - "adapters/{schema_registry,confluent_avro,kafka_stream,spark_session}.py, application/{ports,clean_live_positions}.py, __main__.py"
  - "integration tests of the built image against real Kafka and registry; import contracts; gate steps"
affects: [03-09, 03-10, refinement-processor]
status: complete
plan_head_before: 6f583716fc011d0038a679768f8dc7512541bc14
plan_head_after: 8fe3460af081ea15aeeaea9abf55c976f5a90a46
actuals:
  tokens: 32000
  tasks: 2
  commits: 4
tech-stack:
  added: []
  patterns:
    - "the operator takes narrow columns plus the raw payload bytes; the record is decoded in the JVM twice (once for the narrow columns, once to rebuild it) so no decoded field passes through Python"
    - "application ports are callables: read returns the decoded frame, write takes the kept frame and encodes and writes it; the adapters are composed in __main__, which is the only place that sees more than one"
    - "a test helper confirms the query is reading, with marker Vehicles, before it publishes anything (a new checkpoint starts at the newest offsets)"
key-files:
  created:
    - services/refinement-processor/src/refinement_processor/__main__.py
    - services/refinement-processor/src/refinement_processor/adapters/schema_registry.py
    - services/refinement-processor/src/refinement_processor/adapters/confluent_avro.py
    - services/refinement-processor/src/refinement_processor/adapters/kafka_stream.py
    - services/refinement-processor/src/refinement_processor/adapters/spark_session.py
    - services/refinement-processor/src/refinement_processor/application/ports.py
    - services/refinement-processor/src/refinement_processor/application/clean_live_positions.py
    - services/refinement-processor/src/refinement_processor/domain/vehicle_cleaning_processor.py
    - services/refinement-processor/src/refinement_processor/domain/registered_schema.py
    - services/refinement-processor/src/refinement_processor/tests/conftest.py
    - services/refinement-processor/src/refinement_processor/tests/test_cleaning_integration.py
    - services/refinement-processor/src/refinement_processor/tests/test_package_layout.py
    - services/refinement-processor/README.md
  modified:
    - services/refinement-processor/Dockerfile
    - services/refinement-processor/pyproject.toml
    - services/refinement-processor/src/refinement_processor/settings.py
    - scripts/checks/gate.fish
    - scripts/checks/check_image_digests.py
    - scripts/checks/tests/test_check_image_digests.py
    - docs/engineering-practices/CONSTITUTION.md
key-decisions:
  - "The key travels as the original binary, not a string, so the Clean record's key is the input's key byte for byte."
  - "A record is decodable when it has a key, the zero byte plus the raw schema id (the latest registered version), and PERMISSIVE from_avro gives a non-null Event time; Spark's PERMISSIVE gives a record of nulls on a bad payload, not a null record."
  - "RegisteredSchema lives in domain (a plain data type), because the independence contract showed confluent_avro importing it from schema_registry."
  - "The query is awaited in one-second slices with a stop flag set by SIGTERM; a query that ended on its own is then awaited once more so its failure is raised and the process exits non-zero."
  - "Driver memory 640m stays in the Dockerfile (PYSPARK_SUBMIT_ARGS); the RocksDB provider class and the scratch directory are constants in settings.py."
requirements-completed: [CLEAN-01]
duration: "about 21 min of tool time including four image-and-container runs (start 2026-12-06T17:28:53Z, end 17:49Z); the reading before the start is not counted"
completed: 2026-12-06
---

# Phase 3 Plan 08: The streaming job Summary

The raw event log now reaches the Clean event log through the plan 07 rules as one Spark query in the built image, with per-Vehicle state that survives a container restart, held by 8 integration cases against a real Kafka and Schema Registry and by three import contracts.

## TDD record

- **RED (commit 36c103d).** `test_a_copy_of_a_report_is_removed_and_the_newer_report_follows` against the existing `refinement-processor:dev` image, which held no package. Run: `1 failed`; the message read `no report of the marker Vehicle came out (processor container status exited)` and the container's output `No module named refinement_processor`. The failing assertion is "the processor produced output"; it is a wait inside the test body, not a setup error, but it is an infrastructure-shaped RED (the job did not exist), not an assertion on a record. `gsd_run check tdd-red-evidence` was not run. The failing-first case of `check_image_digests.py` (`refinement-processor:dev` literal) was seen failing before the script change: `1 failed, 52 passed`, then `53 passed`.
- **GREEN (commit e0197d7).** The same case passed (`1 passed in 46.66s`) on the third run. The first two runs failed for a defect in my helper, not in the job: the test published before the helper had confirmed the query was reading, and a new checkpoint starts at the newest offsets, so those reports were never read (the marker records came out, the test's did not). The helper now confirms first inside `send`. The commit carries that fix.
- **Task 2 cases (commit 8fe3460).** The seven further cases passed on their first run, since Task 1's job already implements those rules: there was no RED for them, and I do not claim one. What I did instead: the restart case was run against a mutant (the checkpoint directory deleted in the container before `docker restart`); it failed with `assert 99.0 not in [10.0, 10.0, 99.0, 10.0]`, so the case holds the recovered state. The mutant was reverted (`rg MUTANT` finds nothing). The other six cases were not mutated.
- **REFACTOR.** `RegisteredSchema` moved from `adapters/schema_registry.py` to `domain/registered_schema.py` after the independence contract broke on the first run (see Deviations).

## Accomplishments

- **Task 1.** `VehicleCleaningProcessor` sorts a key's rows by (partition, offset), calls `decide`, yields every row with its capped time and drop reason, and stores `last_kept` in a value state. `clean_positions` groups by key and applies `transformWithState` (Row API, Append, timeMode None). `adapters/confluent_avro.py` strips and checks the 5-byte header, decodes with `from_avro` (PERMISSIVE), and on the way out rebuilds the record from the payload with the capped Event time and `rule_version`, `to_avro` with the registered Clean schema, header put back. `start_cleaning` is read, keep decodable, clean, keep rows with no drop reason, write. The Dockerfile copies the package, creates `/var/lib/refinement-processor` owned by 10001 and sets `PYSPARK_SUBMIT_ARGS="--driver-memory 640m pyspark-shell"`. The jar pins, the `uv sync` cache mount and the x86_64 limit were not touched.
- **Task 2.** Seven integration cases (listed below), the three import contracts, `test_package_layout.py`, gate steps (`import-linter-refinement-processor` in fast mode; `build-processor-image` and `pytest-refinement-processor-integration` in full mode), the README with the plan's four limits, and the Constitution's command block and gate paragraph.

## Verification (what was run and read)

| Check | Result |
| --- | --- |
| `fish scripts/cluster/deploy/build_images.fish refinement-processor` then `pytest -m integration -q` (random order) | `8 passed, 33 deselected in 88.71s`, exit 0 |
| `uv --directory services/refinement-processor run pytest -q` | `33 passed, 8 deselected` |
| lint-imports, mypy over `src/refinement_processor`, `ast-grep scan` | `processor-contracts-ok` printed; lint-imports `3 kept, 0 broken`; mypy `no issues in 23 source files` |
| `ruff check` and `ruff format` over the service | clean |
| pre-commit hook (`gate.fish --fast`) for the three commits | passed (commits went through) |
| `fish -n scripts/checks/gate.fish` | exit 0 |

The integration cases and what each shows: duplicate (a report, a byte-identical copy, a newer report: two Clean records, `rule_version` 1, the input's key); random bytes and an unknown schema id skipped, the following report out; two reports with one Event time, the first offset's latitude kept; 1,012 m in 1 s absent; no coordinates come out null; Event time an hour after Ingest time comes out at Ingest time plus 5 s; a kept report equals its literal expected record (all 18 fields, `route_id` null, `operating_day` 2026-12-01) plus `rule_version`; a copy after `docker restart` still dropped (asserted on the copy's own `speed_ms` of 99.0, not on a count, because a replayed batch may repeat records).

### Planted violations (each seen failing once, then reverted; `git status` showed no planted file afterwards)

| Contract or rule | Plant | Failing line |
| --- | --- | --- |
| hexagonal layers | `domain/planted_layer.py` importing `adapters.kafka_stream` | `hexagonal layers BROKEN`; `refinement_processor.domain is not allowed to import` (`refinement_processor.adapters`) |
| hexagonal layers, exhaustive | `stray.py` in no layer | `hexagonal layers BROKEN`; `- refinement_processor.stray` under the exhaustive message |
| adapters are independent | `kafka_stream.py` importing `adapters.spark_session` | `adapters are independent BROKEN`; `refinement_processor.adapters.kafka_stream is not allowed to import` |
| core imports no transport library | `application/planted_transport.py` with `import confluent_kafka` | `the core imports no transport library BROKEN`; `refinement_processor.application is not allowed to import confluent_kafka` |
| same contract, second library | `domain/planted_metrics.py` with `import prometheus_client` | `refinement_processor.domain is not allowed to import prometheus_client` |
| ast-grep `no-stream-io-in-core` | `application/planted_io.py` returning `frame.writeStream` | `error[no-stream-io-in-core]` at `planted_io.py:5:12`, `ast-grep scan` exit 1; exit 0 after the revert |

Clean-tree direction: `lint-imports` printed `3 kept, 0 broken` and `ast-grep scan` exited 0 after each revert.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Test helper published before the query was reading**
- **Found during:** Task 1 (GREEN runs 1 and 2)
- **Issue:** `Platform.send` published immediately, and a fresh checkpoint starts at the newest offsets, so the test's reports were never read.
- **Fix:** `send` confirms the processor is reading (marker Vehicle round trip) before the first publish; a failure message now lists the Clean records read.
- **Files modified:** `tests/test_cleaning_integration.py`
- **Commit:** e0197d7

**2. [Rule 1 - Bug] An adapter imported another adapter**
- **Found during:** Task 2 (first `lint-imports` run: `adapters are independent BROKEN`, `confluent_avro -> schema_registry`)
- **Fix:** `RegisteredSchema` moved to `domain/registered_schema.py`.
- **Files modified:** `adapters/confluent_avro.py`, `adapters/schema_registry.py`, `domain/registered_schema.py`
- **Commit:** 8fe3460

**3. [Rule 2 - Constitution sync] Command block and gate paragraph**
- **Found during:** Task 2 (CLAUDE.md: a task that adds a CI step treats the Constitution as a hard constraint)
- **Fix:** the processor's `lint-imports` line in Section 3's command block; the gate paragraph names the new step and that `--full` builds `refinement-processor:dev`.
- **Files modified:** `docs/engineering-practices/CONSTITUTION.md`
- **Commit:** 8fe3460

**4. [Rule 3 - Blocking] Lint and type fixes for pyspark's own names**
- **Found during:** Task 1 (ruff N812, N802, N803, S101; mypy attr-defined for names not re-exported by `pyspark.sql.streaming`)
- **Fix:** `# noqa` on the lines that pyspark's alias `F` and `StatefulProcessor`'s method names fix, each with its reason; imports from the defining submodules; the registry's `assert`s became a `LookupError`; `awaitTermination` takes an int.
- **Commit:** e0197d7

**Total deviations:** 4 auto-fixed (2 Rule 1, 1 Rule 2, 1 Rule 3). **Impact:** none on the plan's goals.

### Other notes

- **Commit count.** `commits: 4` is the measured `rev-list` count from the ledger; one of the four (`e141d1f`, a todo document) is the user's, made during the plan. Mine are 36c103d, e0197d7 and 8fe3460.
- **`HEALTH_PORT` is read but nothing listens on it** until the health plan; the README says so. `log` and `health` are not yet in `exhaustive_ignores` because the modules do not exist; the plan that adds them adds the names.
- **Spark logs a warning per micro-batch** (`Writing Avro files with non-nullable Avro schema and nullable catalyst schema will throw runtime exception if there is a record with null value`), four times per batch. A null in a required field would fail the query; a report with a null required field (`operator_id`, `vehicle_number`, `mode`, `event_time`, `ingest_time`) cannot reach `to_avro`, because the raw schema forbids it and the decode requires a non-null Event time. Not tested with a record that breaks this.
- **Memory.** The integration run used a 2 GB container limit like the spike pod; I did not read its peak memory, and the 1.5 GB bar of SPIKE-06 is not re-measured for the real job (SPIKE-06's "real processor does more" margin remains open).
- **The first batch of a fresh processor is slow** (9.6 to 16.9 s in the three runs read), then 1.5 to 2.7 s. The tests wait up to 240 s for the first marker.
- **`/review-tests --depth full`, `/rushmore review` and `/review-comments`** are owed by the phase verification step; none was run here. Rule 4 of review-tests (mutation) over `test_cleaning_integration.py`: functions in `cleaning_rules.py` were not changed by this plan; the one mutant above is mine and not that verdict.
- **Threat T-03-19** (`maxOffsetsPerTrigger`) is set to 10,000 from settings and not exercised by a catch-up test.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register. T-03-18 is mitigated (PERMISSIVE decode, header check, skip; the random-bytes and unknown-id case ends with a following report out and the container running). T-03-19 is mitigated in configuration only (see above). T-03-20 is mitigated (only the latest registered raw id is decoded; the unknown-id frame was skipped). T-03-SC: no package added; `uv lock --check` passed in the gate.

## Self-Check: PASSED

- Files found: `adapters/{schema_registry,confluent_avro,kafka_stream,spark_session}.py`, `application/{ports,clean_live_positions}.py`, `domain/{vehicle_cleaning_processor,registered_schema}.py`, `__main__.py`, `tests/{conftest,test_cleaning_integration,test_package_layout}.py`, `README.md`.
- Commits 36c103d, e0197d7 and 8fe3460 are ancestors of HEAD.

## Review warnings (rushmore review, phase 03, partial coverage: about 100 of 216 files)

- W1: the README does not say where the service departs from the Python preset.
- W4: the `SPARK_*` constants are top-level names tied only by a prefix (EP-13).
- W5: the two observation names are public module strings (X-04).
- W6: `STOP_POLL_SECONDS` is in `__main__.py`, not `settings.py` (EP-10).
- W10: the restart case in `test_cleaning_integration.py` has several acts and one negative assertion.
