---
phase: 06-history-in-the-ui
reviewed: 2026-12-25T19:07:06Z
depth: standard
head: 0cf54151
diff_base: 56727e13~1
files_reviewed: 142
files_reviewed_list:
  - contracts/recording-history.schema.json
  - contracts/snapshot.schema.json
  - contracts/vehicle-backlog-event.schema.json
  - deploy/base/node-exporter/deployment.yaml
  - deploy/base/prometheus/prometheus.yml
  - deploy/base/refinement-processor/cronjob.yaml
  - deploy/base/refinement-processor/deployment-history-reader.yaml
  - deploy/base/refinement-processor/kustomization.yaml
  - deploy/base/refinement-processor/networkpolicy-history-reader.yaml
  - deploy/base/refinement-processor/service-history-reader.yaml
  - deploy/base/refinement-processor/serviceaccount-history-reader.yaml
  - deploy/base/seaweedfs/deployment.yaml
  - deploy/base/seaweedfs/kustomization.yaml
  - deploy/base/seaweedfs/networkpolicy.yaml
  - deploy/base/seaweedfs/s3.json
  - deploy/overlays/nonprod/3-services/kustomization.yaml
  - deploy/overlays/nonprod/4-front/ingressroute.yaml
  - deploy/overlays/prod/4-services/kustomization.yaml
  - deploy/overlays/prod/5-front/ingressroute.yaml
  - mise.toml
  - project.toml
  - scripts/checks/ast-grep/rules/no-nested-function.yml
  - scripts/checks/ast-grep/rules/use-case-starts-no-query.yml
  - scripts/checks/check_image_digests.py
  - scripts/checks/check_schema_regen.fish
  - scripts/checks/gate.fish
  - scripts/cluster/cluster.fish
  - scripts/cluster/inspect/history.sql
  - scripts/cluster/inspect/readings.fish
  - scripts/cluster/lifecycle/deploy.fish
  - scripts/cluster/lifecycle/feed_flag.fish
  - scripts/cluster/lifecycle/history_store.fish
  - scripts/cluster/lifecycle/live_feed.fish
  - scripts/cluster/lifecycle/prod_bootstrap.fish
  - scripts/cluster/lifecycle/run.fish
  - scripts/cluster/lifecycle/state.fish
  - scripts/cluster/lifecycle/store.fish
  - scripts/cluster/lifecycle/upkeep.fish
  - scripts/cluster/prod.fish
  - scripts/feed/measure_ingest_threads.py
  - scripts/feed/measure_stage_age.py
  - scripts/feed/publish_scenario.py
  - services/console-client/package.json
  - services/console-client/src/entities/vehicle/api/vehicle-stream-settings.ts
  - services/console-client/src/pages/live-vehicles/latency/server-time-request.ts
  - services/console-client/src/shared/api/index.ts
  - services/console-server/Dockerfile
  - services/console-server/build.gradle.kts
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/kafka/VehicleReportHandler.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/HelsinkiTimeMapper.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/HistoryGapsController.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsController.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/ServerTimeController.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/records/HistoryGapsResponseRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/records/HistoryMomentResponseRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/records/MomentEndedHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/records/MomentHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/records/MomentVehicleRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/records/RecordingGapResponseRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/HistoryGapsReader.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/HistoryMomentReader.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderEndedHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderGapRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderGapsRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderMomentRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderVehicleRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/StreamSubscriber.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamBroadcaster.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamController.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/records/BacklogEndedHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/records/BacklogStreamItemRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/records/VehicleBacklogEventRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/HaltedVehiclesBuffer.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/RecentPositionsBuffer.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/StreamBacklogBuffer.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/SweepWindow.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/VehicleTrailBuffer.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/exceptions/HistoryUnavailableException.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/exceptions/MomentBeforeHistoryException.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/port/inbound/FollowReplayPort.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/port/inbound/ReadHistoryGapsPort.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/port/inbound/ReadHistoryMomentPort.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/port/outbound/FetchHistoryGapsPort.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/port/outbound/FetchHistoryMomentPort.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/records/BacklogSnapshotRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/records/EndedHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/records/HeldHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/records/HeldStopEventRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/records/HistoryGapsRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/records/HistoryMomentRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/records/RecordingGapRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/records/TrailPointRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/service/ReadHistoryGapsService.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/service/ReadHistoryMomentService.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/BroadcastConfig.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/HistoryConfig.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/ReportIntakeConfig.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/records/BacklogSettingsRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/records/HistorySettingsRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/records/PlatformSettingsRecord.java
  - services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py
  - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/mqtt_feed.py
  - services/refinement-processor/Dockerfile
  - services/refinement-processor/pyproject.toml
  - services/refinement-processor/src/refinement_processor/__main__.py
  - services/refinement-processor/src/refinement_processor/adapters/health.py
  - services/refinement-processor/src/refinement_processor/adapters/inbound/history_api.py
  - services/refinement-processor/src/refinement_processor/adapters/inbound/kafka_stream.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/attach_lake.sql
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/compact_day.sql
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/halt_rows.sql
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/history_rows.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/ingest_buckets.sql
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/position_rows.sql
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/set_row_group_size.sql
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/upkeep.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/kafka/stream.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/drop_metrics.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/offsets_behind.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/progress_log.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/query_health.py
  - services/refinement-processor/src/refinement_processor/application/archive_raw_records_service.py
  - services/refinement-processor/src/refinement_processor/application/clean_live_positions_service.py
  - services/refinement-processor/src/refinement_processor/application/ports/inbound.py
  - services/refinement-processor/src/refinement_processor/application/ports/outbound.py
  - services/refinement-processor/src/refinement_processor/application/read_history_gaps_service.py
  - services/refinement-processor/src/refinement_processor/application/read_history_moment_service.py
  - services/refinement-processor/src/refinement_processor/domain/cleaning_pass.py
  - services/refinement-processor/src/refinement_processor/domain/cleaning_rules.py
  - services/refinement-processor/src/refinement_processor/domain/past_moment.py
  - services/refinement-processor/src/refinement_processor/domain/recording_gaps.py
  - services/refinement-processor/src/refinement_processor/history_reader.py
  - services/refinement-processor/src/refinement_processor/log.py
  - services/refinement-processor/src/refinement_processor/settings.py
  - services/refinement-processor/src/refinement_processor/spark_session.py
  - services/refinement-processor/src/refinement_processor/upkeep.py
  - shared/libs/event-log/java/src/main/java/dev/transitfeed/eventlog/HistoryRead.java
  - shared/libs/event-log/java/src/main/java/dev/transitfeed/eventlog/RecordHandler.java
  - shared/libs/event-log/java/src/main/java/dev/transitfeed/eventlog/ReplayingConsumer.java
  - shared/libs/event-log/python/src/event_log_client/producer.py
  - shared/libs/observability/python/src/service_observability/health_server.py
findings:
  critical: 1
  warning: 10
  info: 0
  total: 11
  necessity: 0
status: issues_found
---

# Phase 6: Code Review Report

**Depth:** standard, plus a `rushmore` diff review
**Range:** `56727e13~1..0cf54151` (`0cf54151` was committed while the review ran)
**Status:** issues_found

## Summary

One blocker: the new past-moment route lets anonymous visitors run `console-server` out of heap. One error: the new reader rolls out with two copies on a node that is already short of memory. The other nine are warnings, three from the correctness read and six from the rules review.

Severity mapping for the frontmatter: `critical` counts BLOCKER (1); `warning` counts ERROR (1) and WARNING (9).

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01 (BLOCKER): Past moments answered from the buffer have no concurrency or memory bound

**File:** `services/console-server/src/main/java/dev/transitfeed/console/application/StreamBacklogBuffer.java:91-110`, `.../adapter/inbound/web/HistoryMomentsController.java:56-76`, `deploy/overlays/prod/5-front/ingressroute.yaml:24-28`

**Failing input:** about 30 concurrent `GET /api/v1/snapshots:lookup?at=<a moment in the last 90 s>`, with clients that read slowly or not at all.

**Why:** A moment the buffer covers never reaches the reader, so the reader's one-at-a-time limit does not apply. Each request builds its own copy of every Vehicle's trail and keeps it while the body is written. The route has only `visitor-rate` (10/s, burst 40 per address) and no in-flight cap. The 06-12 decision not to add a second limit reasons from the reader, which this path skips. `maxHeldPoints` bounds opening streams only.

**Measured:** a throwaway harness over the built classes, filled with 1,342 Vehicles (C-046's largest count) at one report per 3 s, so 80,520 points (C-046's largest answer was 63,063):

- one response: 3.4 MB of JSON and 9.6 MiB retained heap (7.2 MiB at 1,000 Vehicles);
- the pod's heap is 60% of 512 Mi, about 307 MiB (`Dockerfile:25`);
- at `-Xmx307m`, with only the buffer in the heap: no `OutOfMemoryError` at 20 held responses, 2 at 30, 5 at 40.

The running service holds Spring, Tomcat and Kafka too, so it has less room. Not measured: a running `console-server` behind Traefik with slow sockets. That the object graph stays reachable during the write is read from the synchronous serialization. The image sets no `ExitOnOutOfMemoryError`, so the process may also stay up in a damaged state.

**Fix:** hold a permit for the whole request, including the write. A semaphore inside the controller is released before the body is serialized, so use a servlet filter:

```java
if (!places.tryAcquire()) {            // for example new Semaphore(4)
    response.setStatus(503);
    response.setHeader(HttpHeaders.RETRY_AFTER, retryAfterSeconds);
    return;
}
try {
    chain.doFilter(request, response); // covers serialization and the socket write
} finally {
    places.release();
}
```

Also give the lookup path its own rule in both `ingressroute.yaml` files with a per-address `inFlightReq`, as the stream rule has, so one slow client cannot take every permit (this also stops one visitor keeping the reader's single place). Add `-XX:+ExitOnOutOfMemoryError`.

## Warnings

### WR-01 (ERROR): `history-reader` rolls out with two copies at once

**File:** `deploy/base/refinement-processor/deployment-history-reader.yaml:12` (no `strategy`; `kustomize build deploy/overlays/prod/4-services` shows none either)

**Failing state:** any release that changes the reader. The default `RollingUpdate` starts a second pod before the old one stops, asking for another 896 Mi (939,524,096 bytes) on a node where 06-14 already accepted a shortfall of 794,225,869 bytes under C-046 rule 6 and noted processor evictions. The processor, which shares the image and so changes in the same releases, uses `Recreate` and needs its own room back at the same time.

**Consequence (inferred, not tried on a cluster):** the surge pod stays `Pending` until Flux's 15 minute wait fails, or the node comes under memory pressure and evicts.

**Fix:**

```yaml
spec:
  replicas: 1
  strategy:
    type: Recreate
```

Past moments then answer 503 with `Retry-After` during the restart. The reader serves nothing else.

### WR-02 (WARNING): Every expected refusal is logged at WARN with a stack trace

**File:** `.../adapter/inbound/web/HistoryMomentsController.java:71`, `.../HistoryGapsController.java:35`, `.../adapter/outbound/history/HistoryMomentReader.java:47`

**Failing input:** a second lookup while one is being read, or a moment just after the recorded end. The reader answers 503 `busy` or `not_yet_recorded` by design (`history_api.py:98-99`), `HistoryMomentReader` folds that into `HistoryUnavailableException`, and the controller logs `history reader did not answer` with the trace. It did answer. Any visitor can produce these at the rate limit, and a real outage is then hidden among them.

**Fix:** catch the reader's 503 apart from transport and decoding failures, and log it at debug with no trace. Keep WARN for the rest.

### WR-03 (WARNING): A reader that can no longer read stays live and ready

**File:** `services/refinement-processor/src/refinement_processor/adapters/health.py:30-34`, `history_reader.py:83-90`

**Failing state:** after the first scan, every later refresh fails (for example a DuckDB instance invalidated by a fatal error, or a connection that never recovers). `is_live` is always true and `is_ready` never goes back, so Kubernetes neither restarts the pod nor withdraws it. Gaps go stale and lookups fail, and the one signal is a `history_refresh_failed` log line. The DuckDB cause is an inference and was not reproduced.

**Fix:** count consecutive failed refreshes in `ReaderHealthState` and return `is_live() == False` past a bound; a success resets the count. The first-scan loop does not count.

### WR-04 (WARNING): A failing attach is not retried

**File:** `services/refinement-processor/src/refinement_processor/history_reader.py:72` (comment at line 101)

**Failing state:** the catalog or the store is unreachable at start. `attach()` is outside the `try`, so the exception ends the process instead of being logged and retried as the loop's docstring and the comment ("the attach, which waits for the store") describe. The pod then backs off, which delays readiness after the store returns.

**Fix:**

```python
while True:
    lake = None
    try:
        lake = attach()
        scan(lake)
    except Exception as error:  # noqa: BLE001  # the history is not there yet, or no answer
        log_event(LogEvent.HISTORY_REFRESH_FAILED, error=str(error))
        if lake is not None:
            lake.close()
        sleep(seconds)
    else:
        return lake
```

A missing setting (`ValueError` from `connect_lake`) should still end the process.

### WR-05 (WARNING): New tunables sit beside their users (rushmore: EP-10)

**File:** `adapters/inbound/history_api.py:25` (`EPOCH`) and `:29` (`GAPS_PLACES`); `adapters/outbound/iceberg/history_rows.py:30` (`ROWS_PER_SLICE`), `:33` (`APPENDED_SLACK`), `:34` (`EPOCH`); `domain/recording_gaps.py:16` (`INGEST_BUCKET_MS`, read by `settings.py` and `history_rows.py`); `HistoryMomentsController.java:40` (`CLOCK_LEAD`). The `*_limit` globals in `live_feed.fish:34-35`, `store.fish:28` and `upkeep.fish:23-24` follow the same shape.

**Failing state:** a reader looking for the reader's caps and tolerances in `settings.py`, where `history_concurrency` and `DUCKDB` are, does not find them; `EPOCH` is defined twice.

**Good:** the limits, the slack and `EPOCH` defined once in the settings or a concept-named constants module and imported.

### WR-06 (WARNING): Lint switches carry no reason on their line (rushmore: EP-08)

**File:** line 1 of `attach_lake.sql`, `halt_rows.sql`, `ingest_buckets.sql`, `position_rows.sql`, `set_row_group_size.sql`, `scripts/cluster/inspect/history.sql` (and the test's `history_tables.sql`).

Each is a bare `-- noqa: disable=all`; the reason is on line 2 or later.

**Good:** `-- DuckDB's dialect, which the Spark-set sqlfluff cannot parse -- noqa: disable=all`, the shape `create_history_tables.sql:32` already uses.

### WR-07 (WARNING): `age_limit_ms` drops the glossary's "vehicle" (rushmore: X-01)

**File:** `domain/past_moment.py:29`, `settings.py:165`

The value is the Vehicle age limit. The Router says never bare `age`, and Java calls it `vehicleAgeLimit`.

**Good:** `vehicle_age_limit_ms`.

### WR-08 (WARNING): New functions whose names do not start with a Router verb (rushmore: Router "Verbs")

**File:** `history_api.py:77` `_instant`, `:81` `_refusal`, `:122` `_gaps_response`, `:137` `_moment_response`; `history_reader.py:42` `now_ms`; `read_history_gaps_service.py:30` `buckets`, `:34` `appended_to_ms`; `StreamBacklogBuffer.java:91` `momentAt`; `HaltedVehiclesBuffer.java:77` `haltsAt`, `:82` `endedAt`; `HistoryGapsRecord.java:15` `reachingAtLeast`; `HistoryMomentsController.java:82` `momentOf`.

The Router says a function's name starts with a verb from its table. Existing code already strays, so this is consistency, not behaviour.

**Good:** `to_instant`, `create_refusal`, `to_gaps_response`, `to_moment_response`, `get_now_ms`, `get_buckets`, `get_appended_to_ms`; `createMomentAt`, `getHaltsAt`, `getEndedAt`, `applyNewestAtLeast` and `parseMoment` in Java. Alternatively the user records an accessor departure in the Router.

### WR-09 (WARNING): Port query and answer shapes sit in `domain` (rushmore: hexagonal preset, "Roles")

**File:** `domain/past_moment.py:81` `HaltRead`, `domain/recording_gaps.py:38` `IngestScan`

`HaltRead` is the five bounds one halt query takes and `IngestScan` is what one append scan returned. Neither names a glossary concept or survives replacing the store, which the preset requires of a domain type.

**Good:** both beside the ports that carry them, in `application/ports/outbound.py`.

### WR-10 (WARNING): The off-timer terminal fix has no failing test (rushmore: EP-02)

**File:** `scripts/cluster/lifecycle/live_feed.fish` (commit `911bd2a3`)

The fix adds `ssh -n` after a failed arming could report success. The commit records an observation on a pseudo-terminal and no test.

**Good:** a case that runs the arming under a pseudo-terminal with a stand-in `ssh` that reads the terminal, failing without `-n`; or a line saying why no layer can hold it.

## Rushmore review record

**Mechanical checks:** not seen. No gate, lint or test was run for this review.

**Architecture judged:** yes, against Constitution Section 1, `docs/rushmore/entity-router.md`, the hexagonal presets (`README.md`, `java.md`, `python.md`), and for the two client path constants X-05.

**No finding** (over the production files listed above, by reading, not by an exhaustive scan):

- X-04: no new closed-set string comparison in Python, Java or TypeScript. `'ARS'` and `'DEP'` in `halt_rows.sql` are SQL literals and are not reported.
- X-05.
- X-09 checks 3 to 7 on the added and renamed routes. The old aliases are the accepted one-release departure.
- EP-09: the drop-reason values moved unchanged.
- EP-12, EP-13, EP-17.
- EP-02 for `9664a670` and `736c9630` (a test commit precedes each) and `578fd35e` (the test is in the commit). The two CVE pins and the glibc pin are image changes.

**Not judged:**

- X-02, X-03, X-06, X-07, X-08, EP-01, EP-07, EP-11, EP-14, EP-15, EP-16: they are about tests, and the test files were not read. See `06-TEST-REVIEW.md`. None of them is reported clean here.
- EP-03, EP-04, EP-05, EP-06: not audited across the docs and comments. See `06-COMMENT-REVIEW.md` for comments.

## Checked and found no defect

- **Path tricks past the stream caps:** Traefik `v3.8.2` run locally with these two rules. `%76ehicle...`, `%73tream`, `%2D`, `//`, `/./` and `/x/../` are normalised and still hit the capped rule; `%3A` and `;` match neither rule; a trailing slash and `%2F` reach the uncapped rule under a path that is not the stream's (that the server refuses them is from framework defaults, not tried).
- **Reader pod hardening:** the prod render gives it the shared security context and `automountServiceAccountToken: false`.
- **Forgotten `prod:bootstrap`:** documented in `PROD.md:129`.

## Not read

- Test files, `docs/` (except the rule, router, preset, `PROD.md` and spike lines cited), `.planning/` (except the 06-12 and 06-14 decisions), lock files.
- The bodies of the generated `.d.ts` files.
- Files moved with no content change, and the small renaming edits in the ingest's `ingest_message.py`, `normalize.py`, `record.py` and ports were skimmed at most.
- `contracts/server-time`, `vehicle-halt-event` and `vehicle-position-event` schemas, `.prettierignore`, `hfp-feed-ingest/pyproject.toml`.
- Not run: any test, gate or cluster command. Not verified: `kafka-clients` 4.3.2 under the Spark 4.1.4 connector.

---

_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
