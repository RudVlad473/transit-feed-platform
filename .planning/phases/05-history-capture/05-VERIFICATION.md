---
phase: 05-history-capture
verified: 2026-12-16T00:59:13Z
status: passed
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
covered_digest: "v4:sha256:15d1742ad68e5acde45283694747b67d8d545f15fa901c3fef8a60a173aa74dd"
behavior_unverified: 3
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 7/10
  gaps_closed:
    - "All 10 human items have the user's answer (05-UAT.md, 2026-12-16): 4 passed, 6 accepted and not observed"
    - "The missing reviews of quick task 261215-sb3 and 55a7572: run (05-REVIEW-closing.md), its 9 comment rewrites applied in 3289b08"
    - "The three open items of the report before last all have WINDOWS.md rows (17, 18, 19)"
  gaps_remaining: []
  regressions: []
behavior_unverified_items:
  - truth: "05-13: the upkeep removes orphan files"
    test: "Put a file no snapshot names under a table's data folder, older than the procedure's 3-day default, run the upkeep, and list the folder"
    expected: "The orphan file is gone and every file a kept snapshot names is still there"
    why_human: "The integration case asserts only the remove_orphan_files log line; the procedure keeps files younger than 3 days, so no run has been seen removing a file. Accepted by the user 2026-12-15 (WINDOWS.md row 18); not observed."
  - truth: "05-02: console-server's retry wait doubles up to the longest backoff and starts again from the first after a successful poll"
    test: "Keep the Schema Registry refusing connections for several retries, read the waits in console-server's log, restore it, stop it again and read the first wait"
    expected: "Waits double up to the longest backoff; after a good poll the next wait is the first backoff"
    why_human: "No test asserts either. The reset is on any poll that returns, an empty one included (05-REVIEW WR-07). Accepted by the user 2026-12-16 (row 20); the test is Phase 05.1 criterion 7; not observed."
  - truth: "05-05: nonprod:run refuses while live-feed is on or unreadable, and a deploy leaves a flag that is on as it is"
    test: "With live-feed turned on in Flipt's page run `mise run nonprod:run -- true`, then deploy, read the flag, and turn it off"
    expected: "Exit 1 with the refusal naming live-feed; the flag is still on after the deploy"
    why_human: "Cluster scripts with no test; the only sighting is the executor's record in 05-05-SUMMARY. Accepted by the user 2026-12-16 (row 21, which names the refusal only); not observed by the user or this verifier."
human_verification:
  - test: "1. Orphan file removal"
    expected: "A file no snapshot names is gone after the upkeep"
    why_human: "Never observed."
    answer: "Accepted unobserved by the user 2026-12-15 (WINDOWS.md row 18)"
  - test: "2. The first scheduled history-upkeep at a day's size beside the live path"
    expected: "The Job completes, the live p95 stays near 3 to 5 s, no OOM kill"
    why_human: "Needs a day of data on nonprod."
    answer: "Accepted unobserved by the user 2026-12-15 (row 17)"
  - test: "3. The flag and the stream in the user's own browser, and nonprod:run while the flag is on"
    expected: "The ingest names mqtt.hsl.fi then mosquitto, the open page resumes, nonprod:run refuses while the flag is on"
    why_human: "Only Playwright in WSL has done the browser checks."
    answer: "Accepted, not done, by the user 2026-12-15 (row 19)"
  - test: "4. Registry retry backoff"
    expected: "A test of the doubling and reset, or a recorded acceptance"
    why_human: "No test exercises it."
    answer: "Accepted by the user 2026-12-16 (row 20; Phase 05.1 criterion 7)"
  - test: "5. Judgment-tier prohibitions of plans 05-01, 05-09, 05-15, 05-16 and 05-18"
    expected: "The user confirms each held"
    why_human: "Judgment tier."
    answer: "Confirmed by the user 2026-12-16"
  - test: "6. Prohibitions no check enforces (05-05, 05-06, 05-07)"
    expected: "The user accepts each as unenforced, or asks for a check"
    why_human: "No test or gate step holds them."
    answer: "Accepted as unenforced by the user 2026-12-16 (row 22)"
  - test: "7. The readings of plan 05-06"
    expected: "The readings match the plan's acceptance criteria"
    why_human: "Deferred to end of phase by the plan."
    answer: "Passed, user 2026-12-16; HEAD answers 308 where the criterion says 301, GET answers 301"
  - test: "8. The readings of plan 05-14"
    expected: "The readings match the plan's acceptance criteria"
    why_human: "Deferred to end of phase by the plan."
    answer: "Passed, user 2026-12-16"
  - test: "9. The readings of plan 05-18"
    expected: "The readings match the plan's acceptance criteria"
    why_human: "Deferred to end of phase by the plan."
    answer: "Passed, user 2026-12-16; the two blocked services refuse the connection where the plan expected a timeout"
  - test: "10. The rest of review finding CR-01"
    expected: "A recorded acceptance, or the cases added"
    why_human: "CLAUDE.md requires FAIL findings fixed or accepted by the user."
    answer: "Accepted by the user 2026-12-16 (row 23)"
---

# Phase 5: History capture Verification Report

**Phase Goal:** Every position and stop event is kept raw, with its Kafka offset, in an Iceberg lake on SeaweedFS for 7 days, restart-safe. No cleaned history is stored.
**Verified:** 2026-12-16T00:59:13Z
**Status:** human_needed, with every human item answered and nothing new to ask
**Re-verification:** Yes, an update of the 00:25Z report at commit `3289b08`.

No truth, artifact or key link FAILED. All seven live roadmap criteria are verified. Three plan-level must-haves stay present and unproven; the user has accepted them, which does not make them observed.

**Why the status is still `human_needed`:** three truths are behavior-unverified and no override was written, so this verifier's rule does not allow `passed`. `phase uat-passed 05 --uat-only` reads `passed: true` with no blockers, so the `verify-work` step that turns a `human_needed` report into `passed` after UAT can apply.

**Score note:** the 10 is the 7 roadmap criteria plus 3 plan-level truths that no criterion covers and that are not proven. The other plan truths are folded into their criteria.

## What changed since the 00:25Z report

Commits `308aafb` to `3289b08` (`git diff 458c4ad..HEAD`). No behavior changed, so no test was re-run and nonprod was not probed:

| Change | Check |
| --- | --- |
| Comments in `service.yaml`, `persistentvolumeclaim.yaml`, `networkpolicy.yaml` | the parsed YAML is identical |
| Docstrings and comments in 5 test files | the Python syntax trees are identical apart from docstrings |
| Shorter labels in `position-flow.dfd.md` | Flipt, the flag, both archive arrows and the upkeep's schedule are still drawn; 05-16 artifacts 2/2, links 2/2 |
| `05-UAT.md`, `05-REVIEW-closing.md`, `WINDOWS.md` rows 20 to 23, Phase 05.1 criterion 7 | read |

The user's answers below are taken from `05-UAT.md`; this verifier did not see the replies themselves.

## Goal Achievement

Criteria 1, 6 and 7 were moved to other phases and are not part of this one. Evidence from runs was gathered before the edits above.

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 2 | The Iceberg-seams spike result is recorded before the archive query is written, and settles the catalog | VERIFIED | `docs/spikes/SPIKE-05-iceberg-seams.md`. The 05-09 commits touch no service source. The earlier report's commit-time order (record 19:50, archive code 20:23) stands. |
| 3 | The raw history holds every position and stop event, Duplicates and Late events included, with its Kafka offset | VERIFIED | `gate-full.log` (commit `855a123`): `test_history_integration.py` 13 passed; production code on that path has changed only in comments since. Wipe cases (3) passed in my run. |
| 4 | Restarting `refinement-processor` adds no duplicate rows, and a test fails when the pyspark and Iceberg runtime versions disagree | VERIFIED | Restart cases 2 passed in `gate-full.log` (not re-run; only docstrings changed). Version test passed in my unit run; an earlier verifier saw it red with a `4.0` runtime. |
| 5 | The upkeep compacts and expires the kept history, and a rerun for a past date gives the same result | VERIFIED | **Run by me.** The upkeep case with more than 100 snapshots: 1 passed in 658 s; 7 days of rows kept, one data file for the run date, 100 snapshots and 1 manifest. Rerun and replay-after-upkeep cases passed. Orphan-file removal is row P1. |
| 8 | Nonprod's console is reachable at a Duck DNS URL, without the tunnel and by tests; who may reach it is decided first | VERIFIED | **Read by me:** https 200; GET http 301; Let's Encrypt `YR1`, serial `05F0FB4A...925E6`, the same as before the 2026-12-16 deploy. The served bundle holds `Vehicles © HSL 2026`. 80 parallel requests: 64 x 200, 16 x 429. 6 concurrent streams from one address: 4 x 200, 2 x 429. |
| 9 | A person switches nonprod between the feeds by a flag in a self-hosted service's UI, read through OpenFeature; diagrams expanded | VERIFIED | Code read (per-client `functools.partial` binding). `gate-full.log`: feed-switch 7 passed. Ingest unit suite 317 passed. Diagram rechecked after the label edits. The click in Flipt's page was automation. |
| 10 | `console-server` loses no good record while the Schema Registry refuses connections | VERIFIED | `gate-full.log`: `record_whileTheRegistryRefusesConnections_isPushedOnceItAnswers` PASSED. Java production code unchanged since. |
| P1 | 05-13: the upkeep removes orphan files | PRESENT_BEHAVIOR_UNVERIFIED | Run and logged; no run has removed a file. Accepted 2026-12-15. |
| P2 | 05-02: the retry wait doubles to the longest backoff and restarts from the first after a good poll | PRESENT_BEHAVIOR_UNVERIFIED | `VehicleReportConsumer.java:285-298`; no test names a backoff value. Accepted 2026-12-16; test planned in Phase 05.1. |
| P3 | 05-05: `nonprod:run` refuses while the flag is on or unreadable, and a deploy leaves an on flag alone | PRESENT_BEHAVIOR_UNVERIFIED | `run.fish:54-86`, `feed_flag.fish:28-41`; executor's sighting only. Accepted 2026-12-16; row 21 names only the refusal. |

**Score:** 7/10 (3 present, behavior-unverified)

**One plan truth narrowed on purpose:** 05-07 said another pod reaches SeaweedFS on 8333 and 8181. Quick task `261215-sb3` limited those ports to the processor's and the upkeep's pods. This is stricter, so it is not counted as a failure.

### Prohibitions

| Plan | Must not | Tier | Result |
| --- | --- | --- | --- |
| 05-02 | skip a good record because the registry was unreachable | test | Held: unit cases and IT (`gate-full.log`) |
| 05-03 | show HSL data publicly without the credit | test | Held: browser specs (not run by me); the served bundle holds the credit |
| 05-04 | label a record with another broker's source | test | Held: feed-switch cases. The "during a switch" clause rests on the per-client binding read in code |
| 05-05 | publish scenarios while the flag is on or unreadable | test | No enforcement wired; unverified, accepted 2026-12-16 |
| 05-05 | expose Flipt outside the server | test | Held: `gate:fast` run by me, `PASS exposed-services` |
| 05-06 | expose anything but console-server through Traefik | test | Held: same gate step (its `;` path check is a substring test, WR-05 of 05-REVIEW, open) |
| 05-06 | publish the URL before the credit | test | No test; git order credit `3cecdce`, then publish `f3312e1`; accepted 2026-12-16 |
| 05-07 | expose SeaweedFS's other ports, or run `mini` mode | test | No check; applied args read `-ip.bind=127.0.0.1`, no `mini`; accepted 2026-12-16 (row 22 names the ports only) |
| 05-10 | drop or alter a record by cleaning rules | test | Held: `test_history_integration.py` |
| 05-10 | infer a row's `feed_source` | test | Held: the no-header case |
| 05-11 | let the archive or SeaweedFS take the live map down | test | Held: coupling cases, 2 passed in my run; `test_archive_restart.py` |
| 05-13 | delete rows of the seven kept days or later | test | Held: retention unit cases and the upkeep cases |
| 05-01 | install before approval | judgment | Confirmed by the user 2026-12-16; approvals `8b45fb7` precede the jar pin `5930a91` |
| 05-09 | put archive code in that plan | judgment | Confirmed by the user 2026-12-16; commit file lists agree |
| 05-15, 05-16 | carry a portfolio motive in a document | judgment | Confirmed by the user 2026-12-16; my search found none |
| 05-18 | request a production certificate before staging survived a redeploy | judgment | Confirmed by the user 2026-12-16; not independently checked |

### Required Artifacts and Key Links

`verify.artifacts` and `verify.key-links` over all 18 plans (00:25Z, 05-16 again now) miss only renamed files (`routes.yaml`, `pvc.yaml`, `console-server-service.yaml`), a constant moved to `settings.py` (`live-cleaning`), and unusable or plan-text patterns (05-06, 05-09, 05-15). Checked by hand: `cluster.yaml` publishes `443:30443`, the Traefik Service has `nodePort: 30443`, the rendered IngressRoute leads to `console-server` only.

| Artifact | Status | Details |
| --- | --- | --- |
| `test_history_upkeep_integration.py`, `history_snapshots.py` | VERIFIED | Run, passed |
| `test_archive_restart.py`, `test_archive_progress.py`, `test_topic_identity.py` | VERIFIED | In the 141 unit passes |
| `cronjob.yaml` `activeDeadlineSeconds: 3600` | VERIFIED | Rendered, and read on the nonprod CronJob |
| SeaweedFS `networkpolicy.yaml` from-list | VERIFIED | Read on nonprod; the refusal from other pods is the executor's `nc` record |

### Data-Flow Trace (Level 4)

Kafka raw topics through `run_archive` to the two tables (FLOWING), the `feed_source` header from the ingest's binding (FLOWING), the upkeep cutoff from `project.toml` (FLOWING).

### Behavioral Spot-Checks

All run or read by me between 23:52Z on 12-15 and 00:25Z on 12-16, at commit `08aae85`.

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Snapshot expiry, compaction, retention | the one upkeep case, `pytest -m integration` | 1 passed, 658 s | PASS |
| Coupling, wipe, upkeep rerun, replay after upkeep | `pytest -m integration` on those 7 | 7 passed, 1130 s | PASS |
| Processor and ingest unit suites | `uv run pytest` | 141 and 317 passed | PASS |
| Stream reconnect after a 502, no reopen after unmount | `vitest run ... -t 502` | 3 passed | PASS |
| Fast gate | `mise run gate:fast` | exit 0 | PASS |

The integration runs used the local image `refinement-processor:dev`, which differed from the tree in two docstrings only.

Nonprod, read-only: the post-deploy upkeep Job's log shows all five steps on both tables; SeaweedFS ready with 0 restarts; no `archive_query_failed` in the processor's log; Traefik's ServiceAccount cannot list secrets. The CronJob's LAST SCHEDULE was `<none>` at 00:19Z; not read since.

Not run: the other integration cases, the Java and TypeScript suites as a whole, browser specs, `gate:full`, PIT, Stryker, mutmut, the `nc` port check.

### Probe Execution

SKIPPED: the plans declare no probes.

### Test Quality Audit

No skipped or disabled test in `services/*/src` or `tests/browser/specs`. The upkeep assertions are literals and its preconditions are asserted first. `05-REVIEW-closing.md` records that the upkeep case fails when three tidy statements are skipped (the reviewer's run, not mine).

### Decision Coverage

All 18 trackable CONTEXT.md decisions are honored.

### Requirements Coverage

| Requirement | Status | Evidence |
| --- | --- | --- |
| SPIKE-05, HIST-01 | SATISFIED | Truth 2; the applied SeaweedFS args |
| HIST-02 | SATISFIED | Truth 3 |
| HIST-04, HIST-05 | SATISFIED | Truth 4 |
| HIST-06 | SATISFIED | Truth 5 (orphan removal unobserved, P1) |

No orphaned requirement. The six boxes and traceability rows in `REQUIREMENTS.md` and the Phase 5 box in ROADMAP are the orchestrator's to tick.

### Anti-Patterns and Open Warnings

| Where | What | Severity |
| --- | --- | --- |
| added lines since `01f7656` | no TBD, FIXME, XXX, TODO or HACK found at 00:25Z | none |
| `05-REVIEW-closing.md` WR-01 | the one-hour upkeep deadline is sized from a run that expired and removed nothing. A full-size run that overruns is ended and that day is not compacted without a manual run | Warning, open; bears on row 17 |
| `05-REVIEW-closing.md` WR-02 to WR-10 | listed open in the quick task's SUMMARY | Warning |
| `d9e15e6`, `0ed1caa`, `3289b08` | landed during or after the closing review and are not covered by it; diagram labels and the review's own comment fixes | Info |
| `05-REVIEW.md` non-comment warnings | listed in the causing plans' SUMMARYs; some fixed | Warning |

### Advisory (New Scope, Unevidenced)

None.

### Accepted or Confirmed by the User

| # | Item | Date | Answer | Technical status | Row |
| --- | --- | --- | --- | --- | --- |
| 1 | Orphan file removal | 12-15 | accepted | unobserved | 18 |
| 2 | First nightly upkeep at a day's size | 12-15 | accepted | unobserved | 17 |
| 3 | Own-browser checks, refusal while the flag is on | 12-15 | accepted | not done | 19 |
| 4 | Registry backoff | 12-16 | accepted | untested | 20 |
| 5 | Judgment-tier prohibitions | 12-16 | confirmed | resolved by the user | none |
| 6 | Unenforced prohibitions | 12-16 | accepted | unenforced | 22 |
| 7-9 | Readings of 05-06, 05-14, 05-18 | 12-16 | passed | the executor's records, read by the user | none |
| 10 | Rest of CR-01 | 12-16 | accepted | cases not added, mutation not run | 23 |
| | `nonprod:run` refusal seen only by the executor | 12-16 | accepted | unobserved | 21 |
| | `gate:remote-images` exit 1 on four third-party images | 12-15 | accepted | still red, not re-run | 16 |
| | EP-01 override for `handle_archive` | 12-16 | confirmed | recorded in the preferences file | none |

### Human Verification Required

Nothing new. The ten items are answered above.

### Gaps Summary

No gap blocks the goal. The raw history keeps both topics with offsets, restart and rerun safety are held by tests, snapshot expiry has been seen to work, and the public URL behaves as decided. What is unproven is recorded as open rows 17 to 23.

---

_Verified: 2026-12-16T00:59:13Z_
_Verifier: Claude (gsd-verifier)_
