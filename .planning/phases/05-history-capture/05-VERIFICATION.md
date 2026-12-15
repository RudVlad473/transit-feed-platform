---
phase: 05-history-capture
verified: 2026-12-15T19:20:00Z
status: human_needed
score: 6/7 must-haves verified
covered_files:
  - ".planning/phases/05-history-capture/05-01-PLAN.md"
  - ".planning/phases/05-history-capture/05-01-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-02-PLAN.md"
  - ".planning/phases/05-history-capture/05-02-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-03-PLAN.md"
  - ".planning/phases/05-history-capture/05-03-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-04-PLAN.md"
  - ".planning/phases/05-history-capture/05-04-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-05-PLAN.md"
  - ".planning/phases/05-history-capture/05-05-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-06-PLAN.md"
  - ".planning/phases/05-history-capture/05-06-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-07-PLAN.md"
  - ".planning/phases/05-history-capture/05-07-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-08-PLAN.md"
  - ".planning/phases/05-history-capture/05-08-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-09-PLAN.md"
  - ".planning/phases/05-history-capture/05-09-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-10-PLAN.md"
  - ".planning/phases/05-history-capture/05-10-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-11-PLAN.md"
  - ".planning/phases/05-history-capture/05-11-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-12-PLAN.md"
  - ".planning/phases/05-history-capture/05-12-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-13-PLAN.md"
  - ".planning/phases/05-history-capture/05-13-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-14-PLAN.md"
  - ".planning/phases/05-history-capture/05-14-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-15-PLAN.md"
  - ".planning/phases/05-history-capture/05-15-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-16-PLAN.md"
  - ".planning/phases/05-history-capture/05-16-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-17-PLAN.md"
  - ".planning/phases/05-history-capture/05-17-SUMMARY.md"
  - ".planning/phases/05-history-capture/05-18-PLAN.md"
  - ".planning/phases/05-history-capture/05-18-SUMMARY.md"
  - "deploy/base/flipt/deployment.yaml"
  - "deploy/base/refinement-processor/cronjob.yaml"
  - "deploy/base/seaweedfs/deployment.yaml"
  - "deploy/base/traefik/deployment.yaml"
  - "deploy/k3d/cluster.yaml"
  - "deploy/overlays/nonprod/4-front/ingressroute.yaml"
  - "deploy/overlays/nonprod/4-front/middleware.yaml"
  - "docs/diagrams/system/position-flow.dfd.md"
  - "docs/spikes/SPIKE-05-iceberg-seams.md"
  - "scripts/cluster/lifecycle/feed_flag.fish"
  - "scripts/cluster/lifecycle/upkeep.fish"
  - "services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts"
  - "services/console-client/src/pages/live-vehicles/ui/attribution.tsx"
  - "services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/kafka/VehicleReportConsumer.java"
  - "services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py"
  - "services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/feed_flag.py"
  - "services/refinement-processor/Dockerfile"
  - "services/refinement-processor/src/refinement_processor/__main__.py"
  - "services/refinement-processor/src/refinement_processor/adapters/inbound/decode_history.sql"
  - "services/refinement-processor/src/refinement_processor/adapters/inbound/kafka_stream.py"
  - "services/refinement-processor/src/refinement_processor/adapters/outbound/compact_day.sql"
  - "services/refinement-processor/src/refinement_processor/adapters/outbound/create_history_tables.sql"
  - "services/refinement-processor/src/refinement_processor/adapters/outbound/delete_expired_days.sql"
  - "services/refinement-processor/src/refinement_processor/adapters/outbound/expire_snapshots.sql"
  - "services/refinement-processor/src/refinement_processor/adapters/outbound/history_upkeep.py"
  - "services/refinement-processor/src/refinement_processor/adapters/outbound/iceberg_table.py"
  - "services/refinement-processor/src/refinement_processor/adapters/outbound/remove_orphan_files.sql"
  - "services/refinement-processor/src/refinement_processor/adapters/outbound/rewrite_manifests.sql"
  - "services/refinement-processor/src/refinement_processor/adapters/spark_session.py"
  - "services/refinement-processor/src/refinement_processor/application/archive_raw_records.py"
  - "services/refinement-processor/src/refinement_processor/domain/history_retention.py"
  - "services/refinement-processor/src/refinement_processor/tests/test_history_integration.py"
  - "services/refinement-processor/src/refinement_processor/tests/test_history_restart_integration.py"
  - "services/refinement-processor/src/refinement_processor/tests/test_history_upkeep_integration.py"
  - "services/refinement-processor/src/refinement_processor/tests/test_iceberg_pins.py"
  - "services/refinement-processor/src/refinement_processor/upkeep.py"
covered_digest: "v4:sha256:f5687151049c7a997feb1a50bbfbf4d6112830bdcb226dd57d4f5a8e27a53868"
behavior_unverified: 1
overrides_applied: 0
behavior_unverified_items:
  - truth: "Criterion 5, the snapshot-expiry and orphan-removal half: the upkeep expires the kept history's old snapshots (retain_last 100) and removes orphan files"
    test: "After the live archive has run past 100 one-minute commits (about 100 minutes), run `mise run nonprod:run-upkeep <date>` and read `<table>.snapshots` and the bucket's file count before and after"
    expected: "Snapshots older than the newest 100 are gone, a batch replayed after a restart still adds no row, and orphan files are removed"
    why_human: "Every run so far had fewer than 100 snapshots (SPIKE-05: 'nothing to delete'; 05-14: 'fewer than 100 snapshots existed'), so both procedures ran and returned without error but never removed anything. The integration test asserts only `snapshots <= 100`, which a table with 6 snapshots satisfies. Presence of the SQL and a clean exit cannot show that expiry removes what it should and spares what a restart needs."
human_verification:
  - test: "Snapshot expiry and orphan removal on a table with more than 100 snapshots (see behavior_unverified_items)"
    expected: "Old snapshots and orphan files go; no duplicate row after a processor restart that replays its last epoch"
    why_human: "No run has had more than 100 snapshots; the effect of the two procedures has not been seen."
  - test: "The first scheduled run of `history-upkeep` (02:30 UTC) at a day's size, beside the live path at the 8 GiB cap. Read the live p95 of `ingest_to_console_seconds`, the node working set and the Job's five log lines per table."
    expected: "The Job completes, the live p95 stays near its steady 3 to 5 s, no OOM kill in the node"
    why_human: "SPIKE-05 saw the live path stall (p95 141 s during expire_snapshots) at a 3.2 GB day under a 6 GiB cap and left the cause unproven. 05-14 measured at about 1.2 million rows, not 94 million, and recorded the gap as `.planning/WINDOWS.md` row 17 (open). Not measurable without a day of data."
  - test: "In your own browser, through `mise run nonprod:open`: flip `live-feed` in Flipt's page on and off, and with the public URL open restart console-server"
    expected: "The ingest names mqtt.hsl.fi, then mosquitto; the open public page resumes its stream after the restart"
    why_human: "05-05 and 05-18 did both in a visible Chromium driven by Playwright inside WSL, which the summaries themselves say is not the user's browser (CLAUDE.md: judging the page)."
  - test: "The three reviews CLAUDE.md assigns to the phase verification step: `/review-tests --depth full` over the phase's added test files, `/rushmore review` with the preset path, `/review-comments` against `01f7656d5c6dbc7eb8e73e9e7b70a2aae789e92c`"
    expected: "FAIL, BLOCKER, ERROR findings and every non-`keep` comment verdict fixed or accepted by the user before the phase closes"
    why_human: "This verifier did not run them (05-17-SUMMARY says none was run either). Another agent is writing 05-REVIEW.md in this directory; its scope was not read, so whether it covers these three is not verified."
---

# Phase 5: History capture Verification Report

**Phase Goal:** Every position and stop event is kept raw, with its Kafka offset, in an Iceberg lake on SeaweedFS for 7 days, restart-safe. No cleaned history is stored.
**Verified:** 2026-12-15T19:20:00Z
**Status:** human_needed
**Re-verification:** No, initial verification

No truth FAILED. Six of the seven live criteria are verified against code and artifacts. One (criterion 5) is split: compaction, retention deletion and the rerun are shown by a test, but the effect of snapshot expiry and orphan removal has never been seen, so it is routed to human verification with three other items.

## Goal Achievement

Criteria 1, 6 and 7 of the roadmap were moved to other phases (Phase 7, 4.2, 4.2) and are not part of this verification. The seven remaining criteria are the roadmap contract; the PLAN `must_haves` add detail and are folded into the evidence.

### Observable Truths

| # | Truth (roadmap criterion) | Status | Evidence |
| --- | --- | --- | --- |
| 2 | The Iceberg-seams spike result is recorded before the archive query is written, and settles built-in catalog versus Lakekeeper | VERIFIED | `docs/spikes/SPIKE-05-iceberg-seams.md` read in full to line 230: question, seven decision rules (committed 16:01 on 2026-12-14, commit `994b596`), measured result (`2559f92`, 19:14), decisions (`821018e`, 19:50). `archive_raw_records.py` and `iceberg_table.py` first appear in `d6763ba` at 20:23 the same day, so the record precedes the archive code (`git log --diff-filter=A`). Decision: built-in catalog kept although rule 2 (SeaweedFS memory) was missed by 1,052,672 bytes; the user accepted it ("i approve recommended approach") and the limit went to 768 MiB. The rendered Deployment carries `memory: 768Mi`, the node cap 8g in `deploy/k3d/cluster.yaml`. |
| 3 | The raw history holds every position and stop event, Duplicates and Late events included, with its Kafka offset | VERIFIED | Code: `decode_history.sql` keeps `kafka_topic_id, kafka_partition, kafka_offset, appended_time, feed_source`, a record that does not decode becomes a row with `undecoded_value`; `archive_raw_records` is `decoded.select(*columns)` with no filter or watermark; tables in `create_history_tables.sql` partitioned by `days(appended_time)`; topics use `LogAppendTime`. Tests read (`test_history_integration.py`): a Duplicate is two rows with their own offsets, a report ingested 10 minutes late is a row, a null or short value is a row with its bytes, a trigger with nothing new adds no snapshot, no two rows share (topic id, partition, offset). Expected values are literals. `build/closing/gate-full.log` (read, not re-run) shows `test_history_integration.py ............. [100%]` and "34 passed" for the processor's integration run. Nonprod reading in 05-14 (claim): 10 rows for the 10 scenario reports, 4,257,434 rows = 4,257,434 distinct offsets. |
| 4 | Stopping and restarting `refinement-processor` adds no duplicate rows, and a test fails when `pyspark` and the Iceberg runtime version strings disagree | VERIFIED | Version test: **I ran it in both directions.** On the tree, `test_iceberg_pins.py`, `test_history_retention.py`, `test_upkeep_arguments.py`, `test_history_table_fields.py`: 18 passed. On a scratch copy under gitignored `build/` (since trashed) with the Dockerfile's runtime changed from `4.1_2.13` to `4.0_2.13`: 1 failed (`assert '4.0' == '4.1'`), 2 passed, so the test goes red when the runtime and the `pyspark==4.1.3` pin disagree. It also holds the Scala suffix (to the Kafka connector's) and the AWS bundle version (to the runtime's); the Dockerfile has both jars by `ADD --checksum`. Restart: `test_history_restart_integration.py` read: SIGKILL while archiving, and a batch run again after its newest commit file was removed, both assert `offsets == list(range(300))`. `gate-full.log` shows both passing. Direction for the restart test is the executor's claim (05-12-SUMMARY: with the checkpoint deleted it failed with 400 rows for 300 offsets); I did not re-run it. Also on nonprod (05-14, claim): a rollout restart under live load left offsets 0 to 981,620 gap-free. |
| 5 | The history upkeep job compacts and expires the kept history, and rerunning it for a past date gives the same result | PRESENT_BEHAVIOR_UNVERIFIED for the snapshot half; VERIFIED for the rest | Verified: `history_retention.expired_before` (read; D = 2026-12-20, 7 days gives 2026-12-14 00:00 UTC), `history_upkeep.py` runs delete, compact one day, rewrite manifests, expire, orphans, all idempotent. `test_history_upkeep_integration.py` (read; in `gate-full.log` as 3 passed) archives ten days, runs the upkeep for 2026-12-20, and asserts per-day counts equal exactly seven days of 10 literal rows, one data file on the run day (from more than one before), and that a rerun for 2026-12-20 and an earlier date 2026-12-18 leaves the same 70 keys per table. A batch replayed after an upkeep adds no row. `cronjob.yaml` rendered by me (`kustomize build deploy/overlays/nonprod/3-services`): schedule `30 2 * * *`, `timeZone: Etc/UTC`, `concurrencyPolicy: Forbid`, `restartPolicy: Never`, runAsUser 10001, read-only root, no token, 1Gi/1.5Gi. Not seen: `expire_snapshots` (retain_last 100) and `remove_orphan_files` removing anything; no run has had 100 snapshots. See `behavior_unverified_items`. |
| 8 | Nonprod's console is reachable at a Duck DNS URL, usable for UAT without the tunnel and by tests; who may reach it is decided before it is exposed | VERIFIED | **Run by me now** (GET from this machine, no `-k`): `https://nonprod.hsl-rudvlad473.duckdns.org/` answers `HTTP/2 200`; `http://` answers 301 to `https://nonprod.hsl-rudvlad473.duckdns.org/` with no port; `openssl s_client` reads issuer `C=US, O=Let's Encrypt, CN=YR1`, serial `05F0FB4A5AFF69093002D9DE4FEA369925E6`, valid to 2027-03-14, the serial 05-18 recorded before and after a restart and a deploy. Who may reach it: D-09 in `05-CONTEXT.md` (public, rate-limited, no password, user's words). Rendered `4-front`: one IngressRoute to `console-server` only, an ExternalName Service, middlewares `visitor-rate` (10/s, burst 40), `visitor-streams` (4), `total-streams-key` and `total-streams` (50); `deploy/k3d/cluster.yaml` publishes `0.0.0.0:80:30180` and `0.0.0.0:443:30443` and the others stay on `127.0.0.1`. The limits' rejections, the 5-minute stream and the isolation reads are 05-18's own readings (claims; I did not re-run them). `tests/browser/playwright.config.ts` reads `CONSOLE_BASE_URL`. The HSL credit (D-13) is in `attribution.tsx` and the literal in `tests/browser/dsl/console/attribution.ts`. |
| 9 | A person switches nonprod between the test broker and HSL's feed by a flag in a self-hosted flag service's UI; read through OpenFeature; diagrams expanded | VERIFIED | Flipt `v2.14.2@sha256:1218...` in `deploy/base/flipt/deployment.yaml`; seed `live-feed-flag.json` is `enabled: false`; the ingest reads the flag through `openfeature` and `OFREPProvider` in `feed_flag.py`, keeps its source and logs `flag_unread` when the flag is unreadable, and `__main__.py` restarts the feed on a change and binds `feed_source` per client with `functools.partial`. `FLAG_SERVICE_URL: http://flipt:8080` is in the rendered ingest ConfigMap. `run.fish` calls `read_live_feed_flag` (refuses while on or unreadable, per 05-05). `docs/diagrams/system/position-flow.dfd.md` draws Flipt, the developer flipping it through the tunnel, Traefik, the two archive queries, the lake and the upkeep. `test_feed_switch_integration.py` shows 7 passed in `gate-full.log` (ingest: 40 passed). The click in Flipt's page was done by automation in WSL (05-05), not by the user. |
| 10 | `console-server` loses no good record while the Schema Registry refuses connections | VERIFIED | `VehicleReportConsumer.java` classifies SocketException, SocketTimeoutException, UnknownHostException and a RestClientException with status 500 or above as retryable, with a doubling backoff reset after success; a 404 is skipped. `TcpForwarder.java` exists in test support. `gate-full.log` lists `VehicleReportConsumerIT > record_whileTheRegistryRefusesConnections_isPushedOnceItAnswers PASSED` beside `record_afterForeignBytes_isStillPushed PASSED` and `truncatedRecord_followedByAValidOne_isSkippedAndTheValidOneIsPushed PASSED`. Failing-first on the pre-plan code is 05-02's claim; I did not re-run it. |

**Score:** 6/7 truths verified (1 present, behavior-unverified for the snapshot half of criterion 5)

### Plan-level must-haves not on the roadmap

- **SPIKE-05 / HIST-01 storage** (05-07): rendered `seaweedfs` Deployment reads `server -dir=/data -filer -s3 -s3.port.iceberg=8181 ... -ip.bind=127.0.0.1 -s3.ip.bind=0.0.0.0`, pinned `chrislusf/seaweedfs:4.57@sha256:ac75...`, with a NetworkPolicy and the Secret `seaweedfs-credentials` taken by `secretKeyRef` (keys never in the manifest). The port check and DuckDB attach are 05-07 readings (claims; SPIKE-05 record has the figures).
- **Archive cannot take the live map down** (05-11): `handle_archive` catches every archive exception, restarts with backoff 5 s doubling to 300 s (`test_archive_restart.py`: waits `[5,10,20,40,80,160,300,300,300]`), `QueryHealthListener` acts on `LIVE_QUERY_NAME == "live-cleaning"` only. `test_history_coupling_integration.py` (2 cases) passed in `gate-full.log`.
- **Offsets lost logged** (05-12): `ArchiveLossListener` is registered beside the health listener in `__main__.py`; `test_archive_progress.py` is in the passing unit run.
- **Config of the processor on nonprod**: rendered Deployment `Recreate`, 2304Mi request and limit, CPU limit 4, archive claim at `/var/lib/refinement-processor/archive`, live checkpoint an `emptyDir`, `CATALOG_URI: http://seaweedfs:8181`, `STOP_EVENT_TOPIC` set. These are SPIKE-05's decisions applied.

### Required Artifacts

`verify.artifacts` over all 18 plans: 15 plans all-pass; 3 report a miss, each explained and none a missing implementation.

| Plan | Reported | Reading |
| --- | --- | --- |
| 05-06 | `deploy/overlays/nonprod/4-front/routes.yaml` not found | Renamed by quick task 261215-opm (`5b5f8ac`, "name manifest files for their kind") to `ingressroute.yaml` and `middleware.yaml`; both exist and render |
| 05-08 | `deploy/base/refinement-processor/pvc.yaml` not found | Renamed to `persistentvolumeclaim.yaml`; the claim `refinement-processor-archive` renders (2Gi, ReadWriteOnce) |
| 05-11 | `query_health.py` lacks pattern `live-cleaning` | The name moved to `settings.LIVE_QUERY_NAME = "live-cleaning"`, imported by `query_health.py` and `kafka_stream.py` |

Key links: `verify.key-links` reported three failures (05-06, 05-09, 05-15). Reading: 05-06's `console-server-service.yaml` is now `service.yaml` (same rename), and its `30443` pattern was neutralised by the tool (I read the link by hand: `cluster.yaml` publishes `443:30443`, the Traefik Service has `nodePort: 30443`); 05-09's pattern `max_offsets` is in `settings.py` (`ARCHIVE_MICRO_BATCH = 500_000`, `1 minute`, equal to the spike's decision) not in the plan or record text; 05-15's pattern was empty. All three are plan-text drift, not broken wiring.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| --- | --- | --- | --- | --- |
| `positions` / `stop_events` tables | rows | Kafka raw topics through `run_archive`, `from_avro` of the registry's latest schema, Iceberg sink | Yes: ITs read rows back through DuckDB-equivalent reader; 05-14 read 4.26 million live rows with 0 gaps | FLOWING |
| `feed_source` column | header `feed_source` | the ingest's `functools.partial` binding, read by `decode_history.sql` from `headers` | Yes, `test` and `live` rows seen on nonprod (05-14, claim) | FLOWING |
| `history-upkeep` cutoff | `[history] days` | `project.toml` through `load_history_days` | Yes (`test_upkeep_arguments.py`, retention tests) | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Iceberg pins agree, retention rule, upkeep arguments, table fields match schemas | `uv run --frozen pytest` on 4 files, `-p no:randomly` | 18 passed | PASS |
| Pins test fails when the runtime disagrees | same file on a scratch Dockerfile with `4.0_2.13` | 1 failed, 2 passed | PASS (fails as it should) |
| Public URL serves, redirects, holds a production certificate | `curl` and `openssl s_client` against the nonprod host | 200; 301 without port; issuer Let's Encrypt `YR1` | PASS |
| Manifests render | `kustomize build deploy/overlays/nonprod/{2-platform,3-services,4-front}` | all three built (1007, 582, 365 lines) | PASS |

Not re-run, by instruction: `gate:full`, the deploys, the browser projects, and every Testcontainers integration test. For those I read `build/closing/gate-full.log` (gitignored, written 2026-12-15 on commit `855a123`; the commits after it touch `.planning/ROADMAP.md`, `CLAUDE.md` and the 05-17 SUMMARY only, by `git diff --stat 855a123 HEAD`). That log ends "gate: full passed" and lists 317 and 129 unit passes, 40 ingest and 34 processor integration passes and 281 console-client tests.

### Probe Execution

SKIPPED. The plans declare no `probe-*.sh` and `find scripts -path '*/tests/probe-*.sh'` was not needed for a phase whose evidence is tests, gates and nonprod readings.

### Requirements Coverage

`.planning/REQUIREMENTS.md` carries SPIKE-05, HIST-01, HIST-02, HIST-04, HIST-05, HIST-06 as `- [ ]` and `Pending` in the traceability table (lines 278 to 293, 434 to 440). **SC-8, SC-9 and SC-10 do not appear in REQUIREMENTS.md at all** (`rg` finds no `SC-` there); they are phase-local labels for roadmap criteria 8, 9 and 10 (the roadmap's Phase 5 `Requirements:` line lists only the six). Phase 4.2 uses the same `SC-n` convention in its plan list. So there is nothing to check for those three; they are covered by truths 8, 9 and 10 above.

| Requirement | Source plans | Status | Evidence |
| --- | --- | --- | --- |
| SPIKE-05 | 05-01, 05-07, 05-08, 05-09, 05-16 | SATISFIED | Truth 2. Record `docs/spikes/SPIKE-05-iceberg-seams.md`; pointers in `docs/stack/SPIKES.md` (C-021), `ADR-tech-0004` and `docs/stack/CONVENTIONS.md` (rg found each). Not checked here: the box is `[ ]`, executors skipped `mark-complete`. |
| HIST-01 | 05-01, 05-07, 05-09, 05-16 | SATISFIED | SeaweedFS rendered with S3 on 8333 and the Iceberg REST catalog on 8181, one `weed server`; ADR-tech-0005 holds the decision. |
| HIST-02 | 05-10, 05-11, 05-12, 05-13, 05-14, 05-16 | SATISFIED | Truth 3. |
| HIST-04 | 05-01, 05-08 | SATISFIED | Truth 4, version test run both ways. |
| HIST-05 | 05-11, 05-12, 05-14 | SATISFIED | Truth 4. Direction for the restart test is a claim. |
| HIST-06 | 05-13, 05-14, 05-15, 05-16 | SATISFIED for compaction, retention and rerun; snapshot expiry effect unobserved | Truth 5. |
| SC-8 | 05-03, 05-06, 05-15, 05-16, 05-18 | SATISFIED | Truth 8. |
| SC-9 | 05-01, 05-04, 05-05, 05-15, 05-16 | SATISFIED | Truth 9. |
| SC-10 | 05-02 | SATISFIED | Truth 10. |

Orphaned requirements: none. Every ID REQUIREMENTS.md maps to Phase 5 (SPIKE-05, HIST-01, 02, 04, 05, 06) appears in a plan's `requirements`. HIST-03 is `Descoped` and is not Phase 5's.

**Why six boxes are still unchecked.** The executors skipped `mark-complete` because `requirements.ready-ids` reported the IDs blocked on sibling plans (each ID spans several plans, for example HIST-02 across 05-10 to 05-14 and 05-16). I did not reproduce that report: `gsd-tools query requirements.ready-ids --phase 05` returned `{"ready":["05"],"blocked":[],"total":1}`, which does not list IDs and so says nothing about them. What I can say is that all 18 plans now have a SUMMARY, so the blocking reason (an unfinished sibling) is gone, and the REQUIREMENTS boxes, the traceability rows and ROADMAP line 36 (`- [ ] **Phase 5**`) still need to be ticked by the orchestrator once the human items below are settled. `05-17-SUMMARY.md` frontmatter still reads `status: blocked-on-user-decision` although its Dispositions section records the user's answer; also stale.

### Anti-Patterns Found

| Scope | Pattern | Severity | Result |
| --- | --- | --- | --- |
| Added lines `01f7656..HEAD` in `services deploy scripts tests docs mise.toml project.toml` (Traefik CRDs and Strimzi manifest excluded) | `TBD`, `FIXME`, `XXX` | none | no match, so the debt-marker gate does not fire |
| same | `TODO`, `HACK`, `PLACEHOLDER` | none | no match |
| `deploy`, `docs`, `scripts`, `mise.toml`, service READMEs, `CLAUDE.md` | stale statements ("permanently in test mode", "only over SSH", "waits for prod") | none | the hits left are correct statements (NONPROD.md line 56, CONSTITUTION line 345, TRIAGE C-042, ADR 0020's own history); `CLAUDE.md` line 19 now says "starts in test mode ... `live-feed` switches", applied in `f1fc35d` |

Known, accepted or open items that are not gaps for the goal:

- **`gate:remote-images` exits 1** on four third-party images (cp-schema-registry 8.4.1, fluent-bit 5.2.1, strimzi/kafka, strimzi/operator; HIGH OS-package advisories with a fix, 0 CRITICAL). The pins date from phases 01-08 and 01.1-09; the executor's check was `git log -S` plus the fluent-bit digest at base and HEAD (the other three by introducing commit only; the advisories' dates were not checked, and nobody checked whether fixed upstream tags exist). The user accepted this on 2026-12-15 ("approved", recorded in 05-17-SUMMARY Dispositions). It stays red for the scheduled scan (`deferred-items.md`, `WINDOWS.md` row 16, open). Consequence: the repository's remote-image gate cannot go green until a repin or an accepted-findings entry.
- `deferred-items.md` open entries I did not investigate beyond reading: an archive start or topic-id check that hangs holds the supervisor loop (05-11); a live query that stops at start when the raw subject's latest version has a field the Clean subject lacks (05-10, existing code); archive checkpoints of earlier topic ids accumulate on the claim; the ingest's liveness probe once killed it after a burst (05-09); an unused `acme-staging.json` and the old `stream-cap-key` Middleware remain in the cluster.
- 05-17's edge accounting (13 = 10 + 3) was copied from the plan; the three unclassified edges (HIST-01, HIST-04, HIST-05) are flagged assumptions. I did not re-derive it.
- The system diagram keeps an old `lake -- read --> clean` arrow that predates the phase; the archive does not read the lake.

### Human Verification Required

#### 1. Snapshot expiry and orphan removal
**Test:** after the archive has committed more than 100 snapshots, run `mise run nonprod:run-upkeep <date>` and read `<table>.snapshots` and the bucket's object count before and after.
**Expected:** snapshots beyond the newest 100 go, orphan files go, and a processor restart afterwards adds no duplicate.
**Why human:** no run has had 100 snapshots; the two procedures have only been seen doing nothing.

#### 2. The first scheduled upkeep at a day's size
**Test:** after 02:30 UTC read the Job `history-upkeep-<epoch>`, the live p95 over the same minutes and the node's working set.
**Expected:** the Job completes; the live path does not stall (SPIKE-05 saw 141 s p95 at a 3.2 GB day under 6 GiB; 05-14 saw none at 1.2 million rows under 8 GiB).
**Why human:** needs a real day of data; open as `WINDOWS.md` row 17.

#### 3. The flag and the public page in your own browser
**Test:** `mise run nonprod:open`, flip `live-feed` in Flipt's page, then restart console-server with the public URL open.
**Expected:** the ingest names `mqtt.hsl.fi` then `mosquitto`; the page resumes its stream.
**Why human:** the earlier runs were Playwright in WSL, which the summaries call not the user's browser.

#### 4. The three reviews of CLAUDE.md
**Test:** `/review-tests --depth full`, `/rushmore review` (with the preset path from CLAUDE.md), `/review-comments`, over `01f7656d5c6dbc7eb8e73e9e7b70a2aae789e92c..HEAD`.
**Expected:** FAIL, BLOCKER and ERROR findings fixed or accepted; non-`keep` comment verdicts applied or accepted; WARNINGs listed in the causing plan's SUMMARY.
**Why human:** not run by me; not run in 05-17; whether 05-REVIEW.md covers them is not verified.

### Gaps Summary

No gap blocks the phase goal. The raw history is written for both topics with offsets, restart and rerun safety are shown by tests that passed in the closing run and, for the version test, by a red/green pair I ran myself, and the three public-facing criteria hold against the live URL and the rendered manifests. The status is `human_needed` rather than `passed` because snapshot expiry has never removed anything, the upkeep has not run at a day's size, the in-browser checks were not the user's browser, and the three reviews CLAUDE.md requires at this step are not run.

Bookkeeping for the orchestrator after the human items: tick the six boxes and the traceability rows in REQUIREMENTS.md, tick Phase 5 at ROADMAP line 36, and correct `05-17-SUMMARY.md`'s `status`.

---

_Verified: 2026-12-15T19:20:00Z_
_Verifier: Claude (gsd-verifier)_
