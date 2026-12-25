<!-- markdownlint-disable MD013 -->
<!-- The repository's documents keep one paragraph per line. -->

# Phase 6 review of nine engineering preferences

Mode: `rushmore` review, limited to EP-03, EP-04, EP-05, EP-06, EP-07, EP-11, EP-14, EP-15 and EP-16. Range `56727e13~1..HEAD` (`7f9a5cea`; 135 commits, 362 files). Uncommitted work in the tree is outside the range and was not judged. No test, gate or lint was run, so no mechanical check is counted as covering a rule (mechanical check not seen). Placement, naming and the other rules were not looked at.

## Result by rule

| Rule | Result |
| --- | --- |
| EP-03 claims name their evidence | No finding in what was read |
| EP-04 empirical claim enforced by a test | 4 findings |
| EP-05 removal verified against a deletion | 1 finding |
| EP-06 scope, pattern, idiom | No finding on scope counts; the pattern and framework-docs half not judged |
| EP-07 tests leave no artifact | 1 finding (manual work; none found in tests) |
| EP-11 tests at the lowest layer | 2 findings, both already in `06-TEST-REVIEW.md` |
| EP-14 slow test is a defect | 1 finding |
| EP-15 raised timeout states its measurement | No finding in the limits the diff adds |
| EP-16 end-to-end tests stay outside | 1 finding (a judgement call) |

No test rule is reported clean, because some changed test files were not read in full (listed at the end).

## Findings

### EP-04

- **EP-04**, `deploy/base/prometheus/prometheus.yml:65-66`: says `container_oom_events_total` "stays 0 under k3d" (seen on Kubernetes 1.35.5, 2026-12-24), and the metric is left out of the scrape because of it. No test re-checks it and it is not marked prose-only. Good: add "no test holds it", or a check that reads the counter after a kill on the cluster.
- **EP-04**, `deploy/overlays/nonprod/4-front/ingressroute.yaml:4-5` and `docs/adr/tech/0016-*.md:43`: say `console-server` decodes `%3A` to `:` and Traefik 3.8.2 does not match it (measured 2026-12-25). The `exposed-services` step (`scripts/checks/gate.fish`, `check_exposed_services`) only checks that the rule text refuses `%3A`; neither tool's behaviour is re-checked at HEAD. The ADR's "The same gate step holds that" reads as if the measurement were held. Good: a test that sends `%3A` to the pinned Traefik and to `console-server`, or "the gate holds the refusal, no test re-checks the behaviour". An untracked `HistoryMomentsLimitFilterTest.java` in the tree sends `%3A`; it was not read or judged.
- **EP-04**, `scripts/cluster/inspect/readings.fish:8`: "an empty string would read whichever context is current (tried 2026-12-24)", unmarked. Good: add "no test holds it", as `scripts/cluster/lifecycle/store.fish:15` does.
- **EP-04**, `scripts/cluster/prod.fish:46`: "Prometheus answers an empty time with the value of now (tried 2026-12-24)", unmarked. Good: the same.

Dated or version-stamped claims that do say no test holds them, and so pass: `services/refinement-processor/Dockerfile` (`useDeprecatedOffsetFetching`), `scripts/cluster/lifecycle/live_feed.fish:53`, `store.fish:15`. Borderline and not counted: `docs/engineering-practices/PERFORMANCE.md:447` states how Linux 6.12 counts OOM kills, with a version and no date. Coverage: dated claims found by searching the added lines of non-Markdown files and the `docs/` diff; the spike record and `06-RESEARCH.md` are measurement records and were not judged.

### EP-05

- **EP-05**, `services/refinement-processor/src/refinement_processor/tests/integration/test_history_reader_token_integration.py:33-39`: the fix for the reader's expired token (`578fd35e`) is verified by a request count (`>= 1` token requests after a forced expiry), against a table that does not exist, so no read is shown to succeed after the old token stops working. `06-14-SUMMARY.md:123` also records that data written after the first hour was not seen to be picked up. Good: a case in which the store refuses the old token and a read of a present table then returns its rows.

Removals checked and found verified against what is gone: buffer retention eviction (test names and `isEmpty` assertions of `RecentPositionsBufferTest`, not the whole file), the gaps service's dropping of buckets past the kept days, the reader closing a discarded attach (`test_history_reader.py`), the store identity's refused writes. `live-feed off` removing its timer is recorded as tried by hand, and the untried cases are stated.

### EP-07

- **EP-07**, `06-14-SUMMARY.md:276` and `06-15-SUMMARY.md:194`: the phase left `/root/mem-trial` on netcup-hsl, 3.0 GB of trial rows in the trash, and scratch under `build/` (`build/06-measure` 34 MB, `06-upkeep` 1.3 MB, `06-endpoints`, `06-research`). The server directory is recorded as waiting on the user's word. Good: delete them once the question they served is closed, which for the server directory and the trash needs the user.

Tests: the added lines of the changed test files were searched for containers, networks, processes, servers, threads and file writes. What was found is closed by its test or fixture (`with` blocks, `--rm`, `tmp_path`, `AutoCloseable`, `join`). This is a search, not a full read.

### EP-11

- **EP-11**, `application` read-moment use case: its arithmetic is exercised only through the built image; `application/tests/unit/` holds no test for it at HEAD (only `test_read_history_gaps_service.py`). This is F3 of `06-TEST-REVIEW.md`. Good: a unit case over a fake read port.
- **EP-11**, `position_rows.sql`: its window and order have no in-process DuckDB case, while `test_history_rows.py` covers `halt_rows.sql` and `ingest_buckets.sql` that way. This is F4 of `06-TEST-REVIEW.md`. Good: the same kind of case for the positions query.

### EP-14

- **EP-14**, `tests/integration/test_history_upkeep_integration.py`: one upkeep case took 265.75 s run alone (`build/0614-upkeep-case.log`, `06-14-SUMMARY.md:70`), over the 3 minutes. No profile, speed-up or move is recorded in `06-14`, `06-15` or `deferred-items.md`. The module's comment still gives 224 s (2026-12-17), from before 06-15 added to the file's case. The 265 s run was a rerun after a lost Spark JVM, not a rerun for slowness. Good: profile it, then make it faster or move it to a rarer run; if the 1500 s limit is the accepted answer, record that and the current figure. The case already runs only in `gate:full`, so the user may consider that the rarer run.

### EP-16

- **EP-16**, `tests/integration/test_history_boundary_integration.py:106-109`: a test that drives `console-server`, the history reader and the store from outside asserts the reader's log (`HISTORY_MOMENT_READ`) to learn who answered. The comment gives the reason (a buffer would answer the same points). Judgement call: the project treats this file as an integration test of the processor, and if it is not end-to-end the rule does not apply. Good: assert what only the reader could answer (a moment the buffer cannot cover), or leave "who was asked" to `HistoryMomentsControllerTest`.

The browser suite's diff is two path constants in two drivers, so it adds nothing under this rule.

## Without a finding

- **EP-03.** Read: the bodies of the 135 commit messages, `06-14-SUMMARY.md` whole, and the claim lines of the other plan SUMMARYs, plus the README and `docs/` diff. No check that did not run was reported as passed, and partial runs and untried paths are named. Nothing was rerun to confirm the reported numbers. `06-VALIDATION.md` and coverage records were not read.
- **EP-06, scope.** Counts are given where checked (`3f5e7df0`, `06-06-PLAN.md`: 26 nested functions in 11 files). The released route rename (`ff5524da`) keeps both old paths for one release and the client and drivers call the new ones; the unreleased rename (`085a18df`) keeps none. A search outside `.planning` found the old route names only where they are deliberately served or tested, in a historical measurement (`PERFORMANCE.md:225`) and as contract or file names. Not judged: whether each recurring change names its pattern and follows the framework's documented idiom, which was not checked against any framework docs.
- **EP-15.** The diff adds two raised limits, both 600 s: `test_history_boundary_integration.py:29` (140 s for its three cases, 2026-12-25) and `test_history_reader_integration.py:34` (121 s, 2026-12-25). Both state the figure and the reason on the spot; each figure is for the file's three cases, not one case. Searching the added lines found no other raised limit. Older module limits the diff did not change were not judged, apart from the note under EP-14.

## Changed test files not read in full

Java: `RecentPositionsBufferTest`, `RecentPositionsBufferPropertyTest`, `HaltedVehiclesBufferTest`, `StreamBacklogBufferTest`, `VehicleStreamBroadcasterBacklogTest`, `VehicleStreamBroadcasterTest`, `VehicleStreamBroadcasterSubscribeDuringPublishTest`, `VehicleStreamControllerTest`, `ArchitectureTest`, `ReportIntakeIT`, `ReportIntakeTest`, `VehicleReportHandlerTest`, `VehicleReportHandlerDispatchTest`, `HandlePositionReportServiceTest`, `HandleStopEventServiceTest`, `BacklogSettingsTest`, `StopEventSettingsTest`, `ServerTimeControllerTest`, `SecurityHeadersFilterTest`, `PushContractValidator`, `SseTestClient`.

Python and SQL: `test_settings`, `test_architecture`, `test_archive_restart`, `test_cleaning_rules`, `test_history_table_fields`, `test_cleaning_integration`, `test_history_integration`, `test_history_upkeep_integration`, `test_drop_metrics_integration`, `test_spark_session_integration`, `test_spark_session`, `image_script`, `history_rows`, `history_snapshots`, `drop_reason_labels`, `test_progress_log`, `progress_json`, `test_drop_metrics`, `test_query_health`, `test_archive_progress`, `test_topic_identity`, `test_health` (two, moved), `test_health_server`, `test_mqtt_feed_integration`, `history_tables.sql`.

TypeScript: `vehicle-backlog.test.ts`, `use-vehicle-stream.test.ts`, `fetch-server-time.test.ts`, `received-frames.ts`, `console-page.ts`.
