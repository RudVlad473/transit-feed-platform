# Phase 4 deferred items

## `trivy fs` skips development dependencies (found in 04-02)

`gate.fish`'s `trivy-fs` step logs "Suppressing dependencies for development and testing" (Trivy 0.76.2, `trivy.yaml` does not include them). Development dependencies get vulnerability results from OSV-Scanner only, and no licence check. This predates the plan. Not changed.

## The pre-commit hook is off in this checkout (found in 04-04)

`core.hooksPath` is unset and `.git/hooks` holds only samples, so no commit here runs `.githooks/pre-commit` (seen 2026-12-07; the Constitution's Section 5 records the same state for 2026-11-27). Enabling it is `git config core.hooksPath .githooks` (README). Git configuration was not changed.

## The ingest's tests run on Python 3.14, its image on 3.13 (found in 04-06)

`uv --directory services/hfp-feed-ingest run python -V` prints 3.14.7 here (2026-12-07), while the Dockerfile's base is 3.13.18 and ruff and mypy target 3.13. `requires-python` is `>=3.13` and the repository has no `.python-version`, so a local test run is not on the interpreter that ships. This predates the plan. Not changed.

## The documents cite preset files that have moved (found in 04-07)

In `custom-ai-skills`, `docs/reference/architecture-presets/` now holds `hexagonal/python.md`, `hexagonal/java.md` and `pipes-and-filters/python.md` (commits `e94effb0` and `a381931e`, seen 2026-12-07). The Constitution's Section 1, `services/hfp-feed-ingest/README.md` and `docs/rushmore/entity-router-polyglot.md` still name the old files (`web-backend-python.md`, `web-backend-java-spring-boot.md`, `pipeline-python.md`). The move happened outside this repository. Not changed.

## A stop event's Event time is not bounded before it reaches the halt state (found in 04-09)

The refinement processor caps a Position report's Event time at its Ingest time plus 5 s, but stop events do not pass through it, the ingest accepts any `tst` up to year 9999, and plan 19's `StopEventMapper` as written caps nothing. One Vehicle clock far ahead would make `HaltedVehiclesBuffer` drop every other halt at once and stop sweeping, and would ignore that Vehicle's later events until real time caught up. The fix belongs in the mapper, which has `ingest_time`. Read from the code, not reproduced. Not changed.

Fixed in 04-19 (`c201981`): `StopEventMapper` caps the Event time at Ingest time plus 5 s. Its test failed before the cap and passes with it.

## console-server drops Clean records for good while the Schema Registry refuses connections (found in 04-16)

In one console-server log of 2026-12-08, 7 records of `hfp.vehicle-position.clean.v1` (offsets 2064190 to 2064196, 17:22:33Z to 17:22:55Z) were logged as `skipping an undecodable record`. The exception was a `RecordDeserializationException` caused by `java.net.ConnectException: Connection refused` from the registry request, so a registry outage is treated as a bad record and the consumer seeks past it. The same warning was seen at 16:18:24Z, after a cluster resume. Read from the logs, not reproduced on purpose. Not changed.
