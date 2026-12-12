# Phase 4 deferred items

## `trivy fs` skips development dependencies (found in 04-02)

`gate.fish`'s `trivy-fs` step logs "Suppressing dependencies for development and testing" (Trivy 0.76.2, `trivy.yaml` does not include them). Development dependencies get vulnerability results from OSV-Scanner only, and no licence check. This predates the plan. Not changed.

## The pre-commit hook is off in this checkout (found in 04-04)

`core.hooksPath` is unset and `.git/hooks` holds only samples, so no commit here runs `.githooks/pre-commit` (seen 2026-12-07; the Constitution's Section 5 records the same state for 2026-11-27). Enabling it is `git config core.hooksPath .githooks` (README). Git configuration was not changed.

## The ingest's tests run on Python 3.14, its image on 3.13 (found in 04-06)

`uv --directory services/hfp-feed-ingest run python -V` prints 3.14.7 here (2026-12-07), while the Dockerfile's base is 3.13.18 and ruff and mypy target 3.13. `requires-python` is `>=3.13` and the repository has no `.python-version`, so a local test run is not on the interpreter that ships. This predates the plan. Not changed.

## The documents cite preset files that have moved (found in 04-07)

In `custom-ai-skills`, `docs/reference/architecture-presets/` now holds `hexagonal/python.md`, `hexagonal/java.md` and `pipes-and-filters/python.md` (commits `e94effb0` and `a381931e`, seen 2026-12-07). The Constitution's Section 1, `services/hfp-feed-ingest/README.md` and `docs/rushmore/entity-router-polyglot.md` still name the old files (`web-backend-python.md`, `web-backend-java-spring-boot.md`, `pipeline-python.md`). The move happened outside this repository. Not changed.

Resolved in 04.2-34 (`c53a058`): the three documents name `hexagonal/README.md`, `hexagonal/java.md` and `hexagonal/python.md`, each checked to exist. Nothing in the documents named `pipeline-python.md` by the time of the fix.

## A stop event's Event time is not bounded before it reaches the halt state (found in 04-09)

The refinement processor caps a Position report's Event time at its Ingest time plus 5 s, but stop events do not pass through it, the ingest accepts any `tst` up to year 9999, and plan 19's `StopEventMapper` as written caps nothing. One Vehicle clock far ahead would make `HaltedVehiclesBuffer` drop every other halt at once and stop sweeping, and would ignore that Vehicle's later events until real time caught up. The fix belongs in the mapper, which has `ingest_time`. Read from the code, not reproduced. Not changed.

Fixed in 04-19 (`c201981`): `StopEventMapper` caps the Event time at Ingest time plus 5 s. Its test failed before the cap and passes with it.

## console-server drops Clean records for good while the Schema Registry refuses connections (found in 04-16)

In one console-server log of 2026-12-08, 7 records of `hfp.vehicle-position.clean.v1` (offsets 2064190 to 2064196, 17:22:33Z to 17:22:55Z) were logged as `skipping an undecodable record`. The exception was a `RecordDeserializationException` caused by `java.net.ConnectException: Connection refused` from the registry request, so a registry outage is treated as a bad record and the consumer seeks past it. The same warning was seen at 16:18:24Z, after a cluster resume. Read from the logs, not reproduced on purpose. Not changed.

## The `boundary` event-schemas case gets a container restarted on nonprod (found in 04-37)

The case reads the topics by `kubectl exec` of a second JVM (`env KAFKA_HEAP_OPTS=-Xmx64m ...`) inside a running container. On 2026-12-10 it failed 3 of 5 times with `command terminated with exit code 137`:

- Once in the broker (`hsl-dual-0`, container `kafka`, limit 1 GiB, running `kafka-get-offsets.sh`): the server's kernel log shows a memory cgroup kill at 12:41:11Z, with the broker's JVM at about 709 MB resident and the second JVM at about 76 MB. Pod state `OOMKilled`, restarts 1 to 2.
- Twice in the Schema Registry (limit 512 MiB, 500m CPU, running `kafka-avro-console-consumer`): the registry failed its liveness probe (`context deadline exceeded`) and the kubelet killed it, at 12:46:24Z and 13:22:04Z; restarts 4 to 6. The kernel logged no memory kill around either. Why it stopped answering is not established; the second JVM taking its CPU or memory is a guess.

Not changed: plan 04-37 was told to change no case and no limit. Options seen, none tried: run the console tools in a pod of their own, or raise the two limits.

Closed by plan 04-38 on 2026-12-10: the case and every other browser read of Kafka are deleted, and the services' tests assert what they asserted (EP-16). No memory limit changed. Why the Schema Registry stopped answering was never established.
