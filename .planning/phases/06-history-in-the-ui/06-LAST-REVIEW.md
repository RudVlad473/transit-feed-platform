---
phase: 06-history-in-the-ui
reviewed: 2026-12-26T02:12:00Z
depth: standard
commits: 1a3a554a^..5c429bff
files_reviewed: 88
files_reviewed_list:
  - deploy/base/prometheus/prometheus.yml
  - deploy/base/refinement-processor/deployment-history-reader.yaml
  - deploy/base/refinement-processor/networkpolicy-history-reader.yaml
  - deploy/base/seaweedfs/networkpolicy.yaml
  - deploy/overlays/nonprod/4-front/ingressroute.yaml
  - deploy/overlays/prod/5-front/ingressroute.yaml
  - docs/adr/tech/0016-abuse-protection-bucket4j.md
  - docs/engineering-practices/CONSTITUTION.md
  - docs/rushmore/entity-router.md
  - docs/spikes/C-046-history-read-path.md
  - project.toml
  - scripts/checks/gate.fish
  - scripts/cluster/inspect/history.sql
  - scripts/cluster/inspect/readings.fish
  - scripts/cluster/lifecycle/history_store.fish
  - scripts/cluster/lifecycle/upkeep.fish
  - scripts/cluster/prod.fish
  - services/console-server/build.gradle.kts
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/ServerTimeController.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/records/MomentEndedHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/records/MomentHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/web/records/RecordingGapResponseRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderEndedHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderGapRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/history/records/ReaderHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamController.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/records/BacklogEndedHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/adapter/outbound/stream/records/VehicleBacklogEventRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/HaltedVehiclesBuffer.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/RecentPositionsBuffer.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/VehicleTrailBuffer.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/port/inbound/ReadHistoryGapsPort.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/port/inbound/ReadHistoryMomentPort.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/port/outbound/FetchHistoryGapsPort.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/port/outbound/FetchHistoryMomentPort.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/records/BacklogSnapshotRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/records/HeldHaltRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/records/HeldStopEventRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/application/records/HistoryMomentRecord.java
  - services/console-server/src/main/java/dev/transitfeed/console/config/records/BacklogSettingsRecord.java
  - services/console-server/src/test/java/dev/transitfeed/console/ArchitectureTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/HistoryGapsControllerTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsControllerTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/HistoryMomentsLimitFilterTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/web/StoppedClockConfig.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamBroadcasterBacklogTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/adapter/outbound/stream/VehicleStreamBroadcasterTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/application/HaltedVehiclesBufferTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/application/RecentPositionsBufferPropertyTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/application/RecentPositionsBufferTest.java
  - services/console-server/src/test/java/dev/transitfeed/console/config/BacklogSettingsTest.java
  - services/hfp-feed-ingest/pyproject.toml
  - services/refinement-processor/Dockerfile
  - services/refinement-processor/src/refinement_processor/adapters/inbound/history_api.py
  - services/refinement-processor/src/refinement_processor/adapters/inbound/kafka_stream.py
  - services/refinement-processor/src/refinement_processor/adapters/inbound/tests/unit/test_history_api.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/attach_lake.sql
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/halt_rows.sql
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/history_rows.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/ingest_buckets.sql
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/position_rows.sql
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/set_row_group_size.sql
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/tests/unit/history_tables.sql
  - services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg/tests/unit/test_history_rows.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/kafka/stream.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/drop_metrics.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/progress_log.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/query_health.py
  - services/refinement-processor/src/refinement_processor/adapters/outbound/query_progress/tests/unit/test_offsets_behind.py
  - services/refinement-processor/src/refinement_processor/application/archive_raw_records_service.py
  - services/refinement-processor/src/refinement_processor/application/clean_live_positions_service.py
  - services/refinement-processor/src/refinement_processor/application/ports/inbound.py
  - services/refinement-processor/src/refinement_processor/application/read_history_gaps_service.py
  - services/refinement-processor/src/refinement_processor/domain/past_moment.py
  - services/refinement-processor/src/refinement_processor/domain/recording_gaps.py
  - services/refinement-processor/src/refinement_processor/domain/tests/unit/test_cleaning_pass.py
  - services/refinement-processor/src/refinement_processor/domain/tests/unit/test_past_moment.py
  - services/refinement-processor/src/refinement_processor/domain/tests/unit/test_recording_gaps.py
  - services/refinement-processor/src/refinement_processor/history_reader.py
  - services/refinement-processor/src/refinement_processor/settings.py
  - services/refinement-processor/src/refinement_processor/spark_session.py
  - services/refinement-processor/src/refinement_processor/tests/integration/conftest.py
  - services/refinement-processor/src/refinement_processor/tests/integration/history_snapshots.py
  - services/refinement-processor/src/refinement_processor/tests/integration/test_cleaning_integration.py
  - services/refinement-processor/src/refinement_processor/tests/integration/test_history_boundary_integration.py
  - services/refinement-processor/src/refinement_processor/tests/integration/test_history_reader_integration.py
  - services/refinement-processor/src/refinement_processor/tests/integration/test_history_reader_token_integration.py
  - services/refinement-processor/src/refinement_processor/tests/integration/test_history_upkeep_integration.py
findings:
  critical: 0
  warning: 5
  info: 2
  total: 7
status: issues_found
---

# Phase 6: review of 1a3a554a^..5c429bff

## Summary

No BLOCKER, and no finding blocks a prod release. The five warnings are three wrong or garbled comments, one ADR sentence that claims test coverage which does not exist, and one helper name.

`.planning/` files in the range are not listed above. `c86ecbf4` landed during the review and was not reviewed.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: The ADR says a test holds `%3A` routing, and it does not (EP-03)

**File:** `docs/adr/tech/0016-abuse-protection-bucket4j.md:47`
**Issue:** "`HistoryMomentsLimitFilterTest` [holds] that `console-server` routes `%3A` to the lookup." The only `%3A` case (`HistoryMomentsLimitFilterTest.java:90-98`) holds four places and expects 503. The filter sends that 503 and returns without calling the chain (`HistoryMomentsLimitFilter.java`, the `tryAcquire` branch), so no handler mapping is consulted. The case shows that the spelling is counted, not that it is routed.
**Fix:** reword to "counts a `%3A` spelling against the places", or add a case that asks `/api/v1/snapshots%3Alookup` with no place held and expects 200 (not run by me).

### WR-02: A rewritten docstring no longer says which case reads `/metrics` (review-comments: rewrite)

**File:** `services/refinement-processor/src/refinement_processor/tests/integration/test_cleaning_integration.py:6-7`
**Issue:** "A case that publishes no frame after that report reads `/metrics` instead." Every ordinary case publishes nothing after its newer report, so the sentence fits all of them. The text it replaced meant the case whose later records are not frames.
**Fix:** "A case whose records after that report are not frames reads `/metrics` instead."

### WR-03: A rewritten comment is garbled (review-comments: rewrite, rules 1 and 2)

**File:** `services/console-server/src/main/java/dev/transitfeed/console/application/records/HeldStopEventRecord.java:6`
**Issue:** "anything heard from it counts as heard" says nothing. It replaced the meaning of `lastHeardMillis`: the newest time of anything heard from the Vehicle.
**Fix:** `/** What is held of one Vehicle. lastHeardMillis counts every report, not only stop events; halts are newest last. */`

### WR-04: The `maxHeldPoints` note lost whose points it bounds (review-comments: rewrite)

**File:** `services/console-server/src/main/java/dev/transitfeed/console/config/records/BacklogSettingsRecord.java:14`
**Issue:** "points held before a 503" reads as the buffer's capacity. The limit is on the points of snapshots that connections are still sending (`VehicleStreamBroadcaster.java:50-51,150`).
**Fix:** "points held by opening connections before a 503", as before `1a3a554a`.

### WR-05: `append_filler` starts with no Router verb (rushmore: Router "Verbs")

**File:** `services/refinement-processor/src/refinement_processor/tests/integration/history_snapshots.py:26`
**Issue:** `append` is not in the Router's verb table.
**Fix:** `write_filler`, or record it with the other accepted names in 06-07-SUMMARY's list.

## Info

### IN-01: A comment restates the type's name (review-comments: delete, rule 1)

**File:** `services/console-server/src/main/java/dev/transitfeed/console/application/records/HistoryMomentRecord.java:6`
**Issue:** "The picture at one past moment." on `HistoryMomentRecord`.
**Fix:** delete it.

### IN-02: The warning lists are stale after `c86ecbf4`

**File:** `.planning/phases/06-history-in-the-ui/06-12-SUMMARY.md` and `deferred-items.md`, last sections
**Issue:** both still list 06-FIX-REVIEW's WR-05 as unfixed. `c86ecbf4`, outside this range, fixes it and touches neither.
**Fix:** drop WR-05 from both.

WR-02, WR-03, WR-04 and IN-01 are comment verdicts other than `keep`, so `CLAUDE.md` wants each applied or accepted before the phase closes.

## Already recorded, not counted again

- X-06 on `HistoryMomentsLimitFilterTest` (06-FIX-REVIEW WR-03). `04418bce` added a third deadline case to the ungrouped file. The cases at lines 131 and 142 differ only in the wait and the expected ending, so they could also be one parametrised case.
- EP-08 on the SQL lint switches. `1a3a554a` removed the reasons from several of them, and the SUMMARYs list this under WR-06.

## Checked

| Commit | Result | How |
| --- | --- | --- |
| `1a3a554a` | No code changed | 78 modified files are equal to their parents with comments and docstrings removed (Python AST, YAML and TOML parsed, the rest stripped). The one added file is a todo |
| `3d3c25ca` | The strategy applies over the live Deployment | Read from the other agent's `build/nonprod-deploy.log`: `history-reader` server-side applied and ready. Not my run. The prod overlay renders the same strategy |
| `04418bce` | The case holds its claim | 8 of 8 pass. With the deadline divided by 10, only the new case fails. After the 1 s wait the read took 215 to 258 ms, and 265 to 520 ms on one CPU, against 1 s left |
| `00201aed` | The case holds the reader's renewal | Passes. With only the reader's attach stripped of `OAUTH2_SERVER_URI`, it fails at the reader's read. With both stripped it fails earlier, at the writer's `INSERT`, so the commit's "fails with Unauthorized_401" was not by itself evidence about the reader |
| `e0596e83` | Passes on GitHub | Locally 2 of 3 upkeep cases passed. The compaction case, which uses the change, was cut off by my 900 s cap while another agent's browser run held the load near 12 |
| `3f1f13e2`, `3acf016e`, `5c429bff` | WR-01 only | Read. Every warning 5c429bff lists as unfixed appears in a plan's SUMMARY |

GitHub `gate` run 51880350043 on `c86ecbf4` (this range plus the comment commit): all six jobs succeeded, `publish` skipped.

## review-tests

Depth: Full. Mode: Tagged (`docs/stack/CONVENTIONS.md`). Calibration read: `strong-suite/IDEAL_VERDICT.md` and the parsimony rulebook's examples (read after the ledger; no class changed).

Scope: the three test files whose cases or helpers changed in behaviour. The other changed test files differ in comments only and were not re-reviewed for test rules.

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1. Black-box | PASS | HTTP status, headers and body; rows and store status |
| 2. Negative to positive | PARTIAL | No violation seen; no state map made |
| 3. Boundaries | PARTIAL | 3 and 4 places are both tested; the deadline is tried at 1 s and 3 s around 2 s |
| 4. Mutation | NOT APPLICABLE | No production function's code changed; the hand mutants above are extra |
| 5. Assertion depth | PASS | Specific values |
| 6. Independence, determinism | PASS | GitHub gate green; 5 local Java runs green |
| 7. Oracle provenance | PASS | Literals |

Parsimony: pattern `^\s*(void historyMoments_|def test_)`; 6, 1 and 3 cases; B=10, S=0, M=0, D=0; all judged by reading, accepted by `parsimony.py`. Offenders: none. Simulation suite: not applicable (real Tomcat, SeaweedFS, Kafka). Parametrisable group: the two cases named under "Already recorded".

one behaviour test per case, shape pinned once per document

Cost: C3 passes (the fixed waits are the behaviour under test). C2 is weakly met by `fillTheBuffer`, rebuilt per case, which predates this range and costs seconds. C1, C4, C5: not applicable to the changes.

## Limits

- The tests ran on a clone of `5c429bff` in `/tmp`, not on a `review_copy.fish` worktree, to leave the repository alone while another agent deployed.
- review-comments: the scan gave 74 units, and I graded them by reading, with no verdicts recorded and no separate grading model. Its parser skips `.sql`, `.fish` and `.toml`; I read those hunks by hand.
- rushmore: the range adds no production unit or dependency, so placement was not judged against the presets. `code-inventory` was not run.
- I did not touch the cluster, and did not verify the SUMMARYs' image-scan and trash claims.
