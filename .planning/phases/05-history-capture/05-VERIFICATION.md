---
phase: 05-history-capture
verified: 2026-12-16T00:25:02Z
status: human_needed
score: 7/10 must-haves verified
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
  - ".trivyignore.yaml"
  - "deploy/base/console-server/service-metrics.yaml"
  - "deploy/base/console-server/service.yaml"
  - "deploy/base/flipt/deployment.yaml"
  - "deploy/base/flipt/persistentvolumeclaim.yaml"
  - "deploy/base/flipt/service.yaml"
  - "deploy/base/hfp-feed-ingest/service-metrics.yaml"
  - "deploy/base/refinement-processor/cronjob.yaml"
  - "deploy/base/refinement-processor/service-metrics.yaml"
  - "deploy/base/seaweedfs/deployment.yaml"
  - "deploy/base/seaweedfs/networkpolicy.yaml"
  - "deploy/base/traefik/deployment.yaml"
  - "deploy/base/traefik/service.yaml"
  - "deploy/k3d/cluster.yaml"
  - "deploy/overlays/nonprod/4-front/ingressroute.yaml"
  - "deploy/overlays/nonprod/4-front/middleware.yaml"
  - "docs/diagrams/system/position-flow.dfd.md"
  - "docs/engineering-practices/ENGINEERING_PREFERENCES.md"
  - "docs/engineering-practices/NONPROD.md"
  - "docs/spikes/SPIKE-05-iceberg-seams.md"
  - "scripts/checks/gate.fish"
  - "scripts/cluster/lifecycle/feed_flag.fish"
  - "scripts/cluster/lifecycle/run.fish"
  - "scripts/cluster/lifecycle/upkeep.fish"
  - "scripts/server/harden.sh"
  - "services/console-client/src/entities/vehicle/api/use-vehicle-stream.test.ts"
  - "services/console-client/src/entities/vehicle/api/use-vehicle-stream.ts"
  - "services/console-client/src/pages/live-vehicles/ui/attribution.tsx"
  - "services/console-server/src/main/java/dev/transitfeed/console/adapter/inbound/kafka/VehicleReportConsumer.java"
  - "services/console-server/src/test/java/dev/transitfeed/console/adapter/inbound/kafka/VehicleReportConsumerIT.java"
  - "services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py"
  - "services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/feed_flag.py"
  - "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/conftest.py"
  - "services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_feed_switch_integration.py"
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
  - "services/refinement-processor/src/refinement_processor/adapters/outbound/tests/test_archive_progress.py"
  - "services/refinement-processor/src/refinement_processor/adapters/outbound/tests/test_topic_identity.py"
  - "services/refinement-processor/src/refinement_processor/adapters/spark_session.py"
  - "services/refinement-processor/src/refinement_processor/application/archive_raw_records.py"
  - "services/refinement-processor/src/refinement_processor/domain/history_retention.py"
  - "services/refinement-processor/src/refinement_processor/tests/conftest.py"
  - "services/refinement-processor/src/refinement_processor/tests/history_snapshots.py"
  - "services/refinement-processor/src/refinement_processor/tests/test_archive_restart.py"
  - "services/refinement-processor/src/refinement_processor/tests/test_history_coupling_integration.py"
  - "services/refinement-processor/src/refinement_processor/tests/test_history_integration.py"
  - "services/refinement-processor/src/refinement_processor/tests/test_history_restart_integration.py"
  - "services/refinement-processor/src/refinement_processor/tests/test_history_upkeep_integration.py"
  - "services/refinement-processor/src/refinement_processor/tests/test_history_wipe_integration.py"
  - "services/refinement-processor/src/refinement_processor/tests/test_iceberg_pins.py"
  - "services/refinement-processor/src/refinement_processor/upkeep.py"
covered_digest: "v4:sha256:54a7769449420c862d48a84d45cd2a7a4d092dd1754db720d937168326b723ce"
behavior_unverified: 3
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 6/7
  gaps_closed:
    - "Criterion 5, snapshot expiry: seen removing snapshots (the upkeep case with more than 100 snapshots, run by this verifier)"
    - "The three CLAUDE.md reviews: run (05-REVIEW.md), the FAILs addressed by quick task 261215-sb3, the 22 comment verdicts applied"
  gaps_remaining: []
  regressions: []
behavior_unverified_items:
  - truth: "05-13: the upkeep removes orphan files"
    test: "Put a file no snapshot names under a table's data folder, older than the procedure's 3-day default, run the upkeep, and list the folder"
    expected: "The orphan file is gone and every file a kept snapshot names is still there"
    why_human: "The integration case asserts only the remove_orphan_files log line; the procedure keeps files younger than 3 days, so no run has been seen removing a file. Accepted by the user on 2026-12-15 as an open row."
  - truth: "05-02: console-server's retry wait doubles up to the longest backoff and starts again from the first after a successful poll"
    test: "Keep the Schema Registry refusing connections for several retries, read the waits in console-server's log, restore it, stop it again and read the first wait"
    expected: "Waits double up to the longest backoff; after a good poll the next wait is the first backoff"
    why_human: "No test asserts either. The reset is on any poll that returns, an empty one included (05-REVIEW WR-07), so the doubling may not hold during an outage."
  - truth: "05-05: nonprod:run refuses while live-feed is on or unreadable, and a deploy leaves a flag that is on as it is"
    test: "With live-feed turned on in Flipt's page run `mise run nonprod:run -- true`, then turn it off"
    expected: "Exit 1 with the refusal naming live-feed; with the flag off the command runs"
    why_human: "Cluster scripts with no test. The code is present and wired (run.fish check_feed_flag, feed_flag.fish seeds only an absent flag); the only sighting is the executor's record in 05-05-SUMMARY."
human_verification:
  - test: "Orphan file removal (behavior_unverified item 1)"
    expected: "Recorded as an open row in .planning/WINDOWS.md (no row exists yet)"
    why_human: "Never observed. The user accepted it on 2026-12-15 as open rather than blocking; acceptance does not make it observed."
  - test: "The first scheduled history-upkeep at a day's size, beside the live path at the 8 GiB cap: live p95 of ingest_to_console_seconds, node working set, the Job's log lines"
    expected: "The Job completes, the live p95 stays near 3 to 5 s, no OOM kill"
    why_human: "Not happened: the CronJob's LAST SCHEDULE was <none> at 2026-12-16T00:19Z and the first run is due 02:30 UTC. Open as WINDOWS.md row 17. Accepted by the user on 2026-12-15."
  - test: "In your own browser through `mise run nonprod:open`: flip live-feed on and off in Flipt's page, and with the public URL open restart console-server. While the flag is on, also run `mise run nonprod:run -- true`"
    expected: "The ingest names mqtt.hsl.fi then mosquitto; the open page resumes its stream; nonprod:run refuses while the flag is on"
    why_human: "Only Playwright in WSL has done the browser checks. Accepted by the user on 2026-12-15 as open; no WINDOWS.md row exists yet. The nonprod:run line is behavior_unverified item 3."
  - test: "Registry retry backoff (behavior_unverified item 2): fix or accept"
    expected: "A test of the doubling and reset, or the user's recorded acceptance"
    why_human: "No test exercises it, and this item has no acceptance on record."
  - test: "Judgment-tier prohibitions, one answer each: (05-01) nothing installed or pinned before approval by name; (05-09) no archive code in that plan; (05-15, 05-16) no project document carries a portfolio, CV or showcase motive; (05-18) no production certificate requested before the staging one survived a redeploy"
    expected: "The user confirms each. This verifier's non-authoritative reading is that each held (see the Prohibitions table)"
    why_human: "Judgment tier: unverified-prohibition, human review recommended."
  - test: "Test-tier prohibitions with no wired enforcement: (05-05) no scenario publish while live-feed is on or unreadable; (05-06) no public URL before the HSL credit; (05-07) SeaweedFS's filer, master, volume and admin ports unreachable from outside its pod, no `mini` mode or maintenance worker"
    expected: "The user accepts each as unenforced, or asks for a check"
    why_human: "No test or gate step holds them, so they are unverified by rule, whatever the manifests show."
  - test: "05-06 human check: the SUMMARY's readings: the two ClientHost values beside this machine's address, the 301, the ports published on netcup-hsl, the unchanged claim UIDs."
    expected: "The readings match the plan's acceptance criteria"
    why_human: "Deferred to end of phase by the plan; no record of the user reading them."
  - test: "05-14 human check: the SUMMARY's DuckDB readings: the scenario's report count with feed_source test, live rows during the flip, no gap or duplicate around the restart."
    expected: "The readings match the plan's acceptance criteria"
    why_human: "Deferred to end of phase by the plan; no record of the user reading them."
  - test: "05-18 human check: the SUMMARY's readings: 429 for one address while the other gets 200, 50 of 52 streams, a 5 minute stream, the two blocked services, the memory figures."
    expected: "The readings match the plan's acceptance criteria"
    why_human: "Deferred to end of phase by the plan. Only the one-address 429s were re-observed here."
  - test: "Confirm the rest of review finding CR-01 is accepted: survivor _load_written_time__mutmut_6, _lake_catalog and archive_query_name not held by unit cases, ingest mutation not decided (its mutmut run failed), Java and TypeScript mutation not run"
    expected: "The user's acceptance recorded, or the cases added"
    why_human: "CLAUDE.md requires FAIL findings fixed or accepted by the user before the phase closes; 05-REVIEW proposed accepting the rest, and no record says the user did."
---

# Phase 5: History capture Verification Report

**Phase Goal:** Every position and stop event is kept raw, with its Kafka offset, in an Iceberg lake on SeaweedFS for 7 days, restart-safe. No cleaned history is stored.
**Verified:** 2026-12-16T00:25:02Z
**Status:** human_needed
**Re-verification:** Yes. The previous report was stale (covered files changed). It had no `gaps:`, so every must-have was checked again.

No truth, artifact or key link FAILED. All seven live roadmap criteria are verified. Three plan-level must-haves are present and wired but have no test of their behavior, and several human items are open.

**Score note:** the 10 is the 7 roadmap criteria plus 3 plan-level truths that no criterion covers and that are not proven. The other plan truths are folded into their criteria. The previous 6/7 did not list those three separately, so the two scores do not compare directly.

## Goal Achievement

Criteria 1, 6 and 7 were moved to other phases and are not part of this one.

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 2 | The Iceberg-seams spike result is recorded before the archive query is written, and settles the catalog | VERIFIED | `docs/spikes/SPIKE-05-iceberg-seams.md`. The 05-09 commits touch docs, deploy, scripts and planning files, no service source. The previous report's commit-time order (record 19:50, archive code 20:23) stands. |
| 3 | The raw history holds every position and stop event, Duplicates and Late events included, with its Kafka offset | VERIFIED | `gate-full.log` (commit `855a123`): `test_history_integration.py` 13 passed. Production code on that path has changed only in comments since. Wipe cases (3) passed in my run. |
| 4 | Restarting `refinement-processor` adds no duplicate rows, and a test fails when the pyspark and Iceberg runtime versions disagree | VERIFIED | Restart cases 2 passed in `gate-full.log` (not re-run; the file changed only in its docstring). Version test passed in my unit run (141); the previous verifier saw it red with a `4.0` runtime, and neither file has changed. |
| 5 | The upkeep compacts and expires the kept history, and a rerun for a past date gives the same result | VERIFIED | **Run by me.** The upkeep case with more than 100 snapshots: 1 passed in 658 s; it asserts 7 days of rows kept, one data file for the run date, 100 snapshots and 1 manifest afterwards. Rerun and replay-after-upkeep cases passed (below). Orphan-file removal is separate, row P1. |
| 8 | Nonprod's console is reachable at a Duck DNS URL, without the tunnel and by tests; who may reach it is decided first | VERIFIED | **Read by me:** https 200; GET http 301; Let's Encrypt `YR1`, serial `05F0FB4A...925E6`, the same as before the 2026-12-16 deploy. The served bundle holds `Vehicles © HSL 2026`. 80 parallel requests: 64 x 200, 16 x 429. 6 concurrent streams from one address: 4 x 200, 2 x 429. D-09 records who may reach it. |
| 9 | A person switches nonprod between the feeds by a flag in a self-hosted service's UI, read through OpenFeature; diagrams expanded | VERIFIED | Code read (`__main__.py`, per-client `functools.partial` binding). `gate-full.log`: feed-switch 7 passed; ingest source changed only in its docstring since. Ingest unit suite 317 passed. The click in Flipt's page was automation, see human items. |
| 10 | `console-server` loses no good record while the Schema Registry refuses connections | VERIFIED | `gate-full.log`: `record_whileTheRegistryRefusesConnections_isPushedOnceItAnswers` PASSED. Java production code unchanged since. The backoff's growth and reset are row P2. |
| P1 | 05-13: the upkeep removes orphan files | PRESENT_BEHAVIOR_UNVERIFIED | `remove_orphan_files.sql` is run and logged; no run has removed a file. |
| P2 | 05-02: the retry wait doubles to the longest backoff and restarts from the first after a good poll | PRESENT_BEHAVIOR_UNVERIFIED | `VehicleReportConsumer.java:285-298`; no test names a backoff value. |
| P3 | 05-05: `nonprod:run` refuses while the flag is on or unreadable, and a deploy leaves an on flag alone | PRESENT_BEHAVIOR_UNVERIFIED | `run.fish:54-86`, `feed_flag.fish:28-41`; executor's sighting only. |

**Score:** 7/10 (3 present, behavior-unverified)

**One plan truth narrowed on purpose:** 05-07 said another pod reaches SeaweedFS on 8333 and 8181. Quick task `261215-sb3` limited those ports to the processor's and the upkeep's pods. This is stricter and matches the applied NetworkPolicy, so it is not counted as a failure.

### Prohibitions

| Plan | Must not | Tier | Result |
| --- | --- | --- | --- |
| 05-02 | skip a good record because the registry was unreachable | test | Held: unit cases and IT (passed in `gate-full.log`) |
| 05-03 | show HSL data publicly without the credit | test | Held: browser specs `cluster-smoke` and `accessibility` (not run by me); the served bundle holds the credit |
| 05-04 | label a record with another broker's source | test | Held: feed-switch cases. The "during a switch" clause rests on the per-client binding read in code; no case sends a message mid-switch |
| 05-05 | publish scenarios while the flag is on or unreadable | test | UNVERIFIED, flagged: no enforcement wired |
| 05-05 | expose Flipt outside the server | test | Held: `gate:fast` run by me, `PASS exposed-services` |
| 05-06 | expose anything but console-server through Traefik | test | Held: same gate step (its `;` path check is a substring test, WR-05, open) |
| 05-06 | publish the URL before the credit | test | UNVERIFIED, flagged: no test. Git order: credit `3cecdce` (12-13), publish `f3312e1` (12-14) |
| 05-07 | expose SeaweedFS's other ports, or run `mini` mode | test | UNVERIFIED, flagged: no check. Applied args read `-ip.bind=127.0.0.1`, no `mini` |
| 05-10 | drop or alter a record by cleaning rules | test | Held: `test_history_integration.py` |
| 05-10 | infer a row's `feed_source` | test | Held: the no-header case |
| 05-11 | let the archive or SeaweedFS take the live map down | test | Held: coupling cases, 2 passed in my run; `test_archive_restart.py` |
| 05-13 | delete rows of the seven kept days or later | test | Held: retention unit cases and the upkeep cases |
| 05-01 | install before approval | judgment | Non-authoritative: held. Approvals recorded 2026-12-12 (`8b45fb7`), the jars pinned 12-14 (`5930a91`). **unverified-prohibition, human review recommended** |
| 05-09 | put archive code in that plan | judgment | Non-authoritative: held (commit file lists). Flagged |
| 05-15, 05-16 | carry a portfolio motive in a document | judgment | Non-authoritative: held; no match for portfolio, showcase or show-off in `docs`, `deploy`, the READMEs, `CLAUDE.md`. Flagged |
| 05-18 | request a production certificate before staging survived a redeploy | judgment | Not independently checked; 05-18's record only. Flagged |

### Required Artifacts and Key Links

`verify.artifacts` and `verify.key-links` over all 18 plans give the same misses as the previous report, none a missing implementation: files renamed by quick task `261215-opm` (`routes.yaml`, `pvc.yaml`, `console-server-service.yaml`), a constant moved to `settings.py` (`live-cleaning`), and unusable or plan-text patterns (05-06, 05-09, 05-15). I re-checked by hand: `cluster.yaml` publishes `443:30443`, the Traefik Service has `nodePort: 30443`, and the rendered IngressRoute leads to `console-server` only.

| Artifact added or changed since the last report | Status | Details |
| --- | --- | --- |
| `test_history_upkeep_integration.py`, `history_snapshots.py` | VERIFIED | Run, passed |
| `test_archive_restart.py`, `test_archive_progress.py`, `test_topic_identity.py` | VERIFIED | In the 141 unit passes; cover one lost offset, two checkpoints, an empty offsets file and `handle_archive` |
| `cronjob.yaml` `activeDeadlineSeconds: 3600` | VERIFIED | Rendered, and read on the nonprod CronJob |
| SeaweedFS `networkpolicy.yaml` from-list | VERIFIED | Read on nonprod. The refusal from other pods is the executor's `nc` record, not reproduced |

### Data-Flow Trace (Level 4)

Unchanged in production code since the previous report: Kafka raw topics through `run_archive` to the two tables (FLOWING), the `feed_source` header from the ingest's binding (FLOWING), the upkeep cutoff from `project.toml` (FLOWING).

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Snapshot expiry, compaction, retention | the one upkeep case, `pytest -m integration` | 1 passed, 658 s | PASS |
| Cases touched by the fixture changes: coupling, wipe, upkeep rerun, replay after upkeep | `pytest -m integration` on those 7 | 7 passed, 1130 s | PASS |
| Processor and ingest unit suites | `uv run pytest` | 141 and 317 passed | PASS |
| Stream reconnect after a 502, and no reopen after unmount | `vitest run ... -t 502` | 3 passed | PASS |
| Fast gate on the current tree | `mise run gate:fast` | exit 0; tree unchanged | PASS |

The integration runs used the local image `refinement-processor:dev`, which differs from the tree in two docstrings only (`diff -r`).

Nonprod, read-only: the post-deploy upkeep Job's log shows all five steps on both tables; SeaweedFS is ready with 0 restarts; the processor's log has no `archive_query_failed`; Traefik's ServiceAccount cannot list secrets.

Not run: the restart, history, feed-switch, cleaning and other integration cases not named above, the Java and TypeScript suites as a whole, browser specs, `gate:full`, PIT, Stryker, mutmut, the `nc` port check.

### Probe Execution

SKIPPED: the plans declare no probes.

### Test Quality Audit

No skipped or disabled test found in `services/*/src` or `tests/browser/specs`. The new upkeep assertions are literals, and its preconditions (more than 100 snapshots, more than one manifest) are asserted first, so the snapshot assertion can fail. No circular expectation found in the changed tests.

### Decision Coverage

`check.decision-coverage-verify`: all 18 trackable CONTEXT.md decisions are honored.

### Requirements Coverage

| Requirement | Status | Evidence |
| --- | --- | --- |
| SPIKE-05, HIST-01 | SATISFIED | Truth 2; the applied SeaweedFS args |
| HIST-02 | SATISFIED | Truth 3 |
| HIST-04, HIST-05 | SATISFIED | Truth 4 |
| HIST-06 | SATISFIED | Truth 5 (orphan removal unobserved, P1) |

No orphaned requirement. The six boxes and traceability rows in `REQUIREMENTS.md` and ROADMAP line 36 are still unticked; that is for the orchestrator. `05-17-SUMMARY.md` now reads `status: complete`.

### Anti-Patterns Found

| File | Pattern | Severity | Impact |
| --- | --- | --- | --- |
| added lines `01f7656..HEAD` in code, deploy, scripts, docs | TBD, FIXME, XXX, TODO, HACK | none | no match |
| `deploy/base/seaweedfs/networkpolicy.yaml` | the header states the 8333/8181 restriction twice | Info | comment only |
| quick task `261215-sb3` and `55a7572` diffs | no record of `rushmore review`, `review-tests` or `review-comments` over them | Warning | CLAUDE.md applies these to every diff; the phase review ran before those commits |
| 05-REVIEW warnings | 22 non-comment WARNINGs, listed in the causing plans' SUMMARYs; some fixed | Warning | recorded, not goal blockers |

### Advisory (New Scope, Unevidenced)

None.

### Accepted by the user

| Date | What | Technical status |
| --- | --- | --- |
| 2026-12-15 | Keep the previous report's three open items as recorded rows rather than block the phase | (a) Snapshot expiry: now observed, closed. Orphan-file removal: still unobserved. (b) First nightly upkeep at a day's size: not happened. (c) Checks in the user's own browser: not done. |
| 2026-12-15 | `gate:remote-images` exit 1 on four third-party images | Still recorded as red (`WINDOWS.md` row 16, open); not re-run |
| 2026-12-16 | The EP-01 override for `handle_archive` | Recorded in `ENGINEERING_PREFERENCES.md` |

These acceptances do not cover P2, P3, the prohibitions or the CR-01 remainder.

### WINDOWS.md rows

| Item | Row |
| --- | --- |
| Snapshot expiry and orphan removal | **Needed**, narrowed to orphan-file removal; expiry no longer needs one |
| First nightly upkeep at a day's size | Exists: row 17 (open). Tonight's 02:30 UTC run closes it only if the day it works on is day-sized |
| The two checks in the user's own browser | **Needed** |

### Human Verification Required

1. **Orphan file removal.** Add the open row.
2. **First nightly upkeep at a day's size.** After 02:30 UTC read the Job, the live p95 and the node's memory.
3. **Own browser.** Flip `live-feed` in Flipt's page, restart console-server with the public URL open, and run `mise run nonprod:run -- true` while the flag is on. Add the open row if not done now.
4. **Registry backoff.** Fix with a test, or accept.
5. **Judgment-tier prohibitions.** Confirm 05-01, 05-09, 05-15/05-16, 05-18.
6. **Unenforced prohibitions.** Accept 05-05 (scenario publish), 05-06 (ordering), 05-07 (ports), or ask for checks.
7. **Plan human checks** of 05-06, 05-14 and 05-18: read the SUMMARY's readings.
8. **CR-01 remainder.** Accept, or add the cases.

### Gaps Summary

No gap blocks the goal. The raw history keeps both topics with offsets, restart and rerun safety are held by tests, snapshot expiry has now been seen to work, and the public URL behaves as decided. The status is `human_needed` because three plan-level behaviors have no test and the items above need the user.

---

_Verified: 2026-12-16T00:25:02Z_
_Verifier: Claude (gsd-verifier)_
