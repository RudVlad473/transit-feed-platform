---
phase: "05"
slug: "history-capture"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-12"
---

# Phase 05 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. The requirement-to-test table is in `05-RESEARCH.md`, "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest (processor, ingest), JUnit 5 (console-server), Vitest (client), Playwright (browser) |
| **Config file** | the services' own, existing |
| **Quick run command** | `uv --directory services/refinement-processor run pytest` (likewise ingest); `./gradlew :console-server:test`; `pnpm --dir services/console-client run test` |
| **Full suite command** | `mise run gate:full`, then `mise run gate:browser` where client, server or deploy changed |
| **Estimated runtime** | not measured |

---

## Sampling Rate

- **After every task commit:** the touched service's suite and `mise run gate:fast`
- **After every plan wave:** browser specs only if the console client, console server or deploy changed, and only the matching project
- **Before `/gsd-verify-work`:** everything once; after a fix, only what failed or what the fix touched
- **Max feedback latency:** not set; no runtime measured

---

## Per-Task Verification Map

Filled from the plans' `<automated>` commands after the revision of 2026-12-12 (18 plans; 05-18 was added for D-15). The command column names each task's first check; the plan holds the rest. "W0" in File Exists means the task creates the file; "n/a" means the check reads no test file. `PY` is `uv --directory services/refinement-processor run pytest`, `PI` the same for `services/hfp-feed-ingest`, and test paths are under each service's `src/<package>/`.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 05-01-T1 | 05-01 | 1 | SPIKE-05, HIST-01, HIST-04, SC-8, SC-9 | T-05-01, T-05-02 | evidence per new artifact, nothing installed | record check | `test -f .../05-01-SUMMARY.md && rg -c ...` | n/a | ⬜ pending |
| 05-01-T2 | 05-01 | 1 | same | T-05-01, T-05-02 | blocking human approval of each artifact | human gate | `rg -n '^## Approvals' .../05-01-SUMMARY.md` | n/a | ⬜ pending |
| 05-02-T1 | 05-02 | 2 | SC-10 | T-05-03 | a record produced during a registry outage reaches the stream | integration | `./gradlew :console-server:test --tests '...VehicleReportConsumerIT'` | ✅ | ⬜ pending |
| 05-02-T2 | 05-02 | 2 | SC-10 | T-05-03, T-05-04 | only network and 5xx causes retried, bounded backoff | unit + browser | `./gradlew :console-server:test`; `mise run browser:page-load` | ✅ | ⬜ pending |
| 05-03-T1 | 05-03 | 3 | SC-8 | T-05-05 | one reopen per closed stream | unit | `pnpm --dir services/console-client exec vitest run .../use-vehicle-stream.test.ts` | ✅ | ⬜ pending |
| 05-03-T2 | 05-03 | 3 | SC-8 | T-05-06 | HSL credit on the page (D-13) | unit + browser | `pnpm --dir services/console-client run test`; `mise run browser:page-load` | ✅ | ⬜ pending |
| 05-04-T1 | 05-04 | 4 | SC-9 | T-05-07 | `feed_source` bound to the delivering client | integration | `PI -m integration .../test_event_log.py .../test_service_integration.py` | ✅ | ⬜ pending |
| 05-04-T2 | 05-04 | 4 | SC-9 | T-05-08 | a failed flag read answers None, never false | integration (real Flipt) | `PI -m integration .../adapters/inbound/tests/test_feed_flag.py` | W0 | ⬜ pending |
| 05-04-T3 | 05-04 | 4 | SC-9 | T-05-07, T-05-08, T-05-09 | switch both ways, broker kept when unreadable | integration | `PI -m integration .../tests/test_feed_switch_integration.py` | W0 | ⬜ pending |
| 05-05-T1 | 05-05 | 5 | SC-9 | T-05-10, T-05-11, T-05-13 | Flipt ClusterIP only; findings accepted with expiry | nonprod | `mise run nonprod:deploy`; `mise run gate:remote-images` | n/a | ⬜ pending |
| 05-05-T2 | 05-05 | 5 | SC-9 | T-05-10, T-05-12 | `run` refuses while live or unreadable; page on 127.0.0.1 | nonprod + browser | `mise run nonprod:run -- true && mise run browser:page-load` | n/a | ⬜ pending |
| 05-06-T1 | 05-06 | 6 | SC-8 | T-05-SC | evidence for Traefik, nothing installed | record check | `rg -n 'sha256:...' .../05-06-SUMMARY.md && rg -n '62\.83\.180\.214' ...` | n/a | ⬜ pending |
| 05-06-T2 | 05-06 | 6 | SC-8 | T-05-SC | blocking approval of Traefik, the two ports and the address question | human gate | `rg -n '^## Approvals' .../05-06-SUMMARY.md` | n/a | ⬜ pending |
| 05-06-T3 | 05-06 | 6 | SC-8 | T-05-14, T-05-15, T-05-16, T-05-44, T-05-45, T-05-46 | one HTTPS request through Traefik; visitor's address kept; only 80 and 443 public | server readings | `curl -ksS https://nonprod.../ \| rg -x 200`; `mise run gate:fast && mise run gate:remote-images` | n/a | ⬜ pending |
| 05-18-T1 | 05-18 | 7 | SC-8 | T-05-16, T-05-47 | production certificate that a redeploy keeps | server readings | `curl -sS https://nonprod.../ \| rg -x 200` | n/a | ⬜ pending |
| 05-18-T2 | 05-18 | 7 | SC-8 | T-05-14, T-05-15, T-05-48 | each limit seen to reject; isolation; memory | measurement | 200 parallel requests, at least one 429 | n/a | ⬜ pending |
| 05-18-T3 | 05-18 | 7 | SC-8 | T-05-14, T-05-17 | page-load through the public URL with no 429 | browser | `mise run nonprod:run -- env CONSOLE_BASE_URL=... playwright test --project=page-load` | ✅ | ⬜ pending |
| 05-07-T1 | 05-07 | 8 | HIST-01, SPIKE-05 | T-05-19, T-05-20, T-05-21 | keys only in a deploy-time Secret | nonprod | `mise run nonprod:deploy`; `mise run gate:fast && mise run gate:remote-images` | n/a | ⬜ pending |
| 05-07-T2 | 05-07 | 8 | HIST-01, SPIKE-05 | T-05-19 | only 8333 and 8181 answer | nonprod + browser | `mise run nonprod:deploy && rg ... && mise run browser:page-load` | n/a | ⬜ pending |
| 05-08-T1 | 05-08 | 9 | HIST-04 | T-05-22, T-05-24 | jars pinned by hash and held to pyspark | unit | `PY .../tests/test_iceberg_pins.py` | W0 | ⬜ pending |
| 05-08-T2 | 05-08 | 9 | SPIKE-05 | T-05-23 | secret key never printed (`SecretStr`) | unit + seam | `PY .../tests/test_settings.py && ... mypy` | ✅ | ⬜ pending |
| 05-08-T3 | 05-08 | 9 | HIST-04 | T-05-23 | keys only through `secretKeyRef` | nonprod + browser | `mise run gate:fast && mise run nonprod:deploy && ... && mise run browser:page-load` | n/a | ⬜ pending |
| 05-09-T1 | 05-09 | 10 | SPIKE-05 | T-05-26 | rules committed before any reading | record check | `rg -n '^## Decision rules' ...`; `git apply --check ...` | n/a | ⬜ pending |
| 05-09-T2 | 05-09 | 10 | SPIKE-05, HIST-01 | T-05-25 | memory read under load; hard kill shown by restartCount | measurement | `rg -n '^## Setup\|^## Result' ...` | n/a | ⬜ pending |
| 05-09-T3 | 05-09 | 10 | SPIKE-05, HIST-01 | T-05-25 | cap raised only within D-04 | decision + browser | `rg -n '^## Decisions' ... && mise run nonprod:deploy && mise run browser:page-load` | n/a | ⬜ pending |
| 05-10-T1 | 05-10 | 11 | HIST-02 | T-05-29 | native sink, never `foreachBatch` | integration | `mise run image:build refinement-processor && PY -m integration .../tests/test_history_integration.py` | W0 | ⬜ pending |
| 05-10-T2 | 05-10 | 11 | HIST-02 | T-05-27, T-05-28 | every record a row; bytes kept when not decoded | unit + integration | `PY .../tests/test_history_table_fields.py` | W0 | ⬜ pending |
| 05-10-T3 | 05-10 | 11 | HIST-02 (D-01) | T-05-28 | stop events archived raw | integration | same module, then `PY && mise run gate:fast` | W0 | ⬜ pending |
| 05-11-T1 | 05-11 | 12 | HIST-02 | T-05-30 | the archive cannot take the live map down | unit + integration | `PY .../adapters/outbound/tests/test_query_health.py` | ✅ | ⬜ pending |
| 05-11-T2 | 05-11 | 12 | HIST-05 (D-11, D-12) | T-05-31, T-05-32 | recreated topic archived in full, schema re-read at restart | integration | `PY -m integration .../tests/test_history_wipe_integration.py` | W0 | ⬜ pending |
| 05-12-T1 | 05-12 | 13 | HIST-02 (D-12) | T-05-33 | trimmed offsets logged with their count | unit + integration | `PY .../adapters/outbound/tests/test_archive_progress.py` | W0 | ⬜ pending |
| 05-12-T2 | 05-12 | 13 | HIST-05 | T-05-34 | no duplicate, no gap after a hard kill | integration | `PY -m integration .../tests/test_history_restart_integration.py` | W0 | ⬜ pending |
| 05-13-T1 | 05-13 | 14 | HIST-06 (D-02) | T-05-35 | cutoff a pure rule from the run date | unit | `PY .../domain/tests/test_history_retention.py .../tests/test_settings.py` | W0 | ⬜ pending |
| 05-13-T2 | 05-13 | 14 | HIST-06 | T-05-35, T-05-37 | seven days kept, compacted and expired | integration | `PY -m integration .../tests/test_history_upkeep_integration.py` | W0 | ⬜ pending |
| 05-13-T3 | 05-13 | 14 | HIST-06, HIST-02 | T-05-36 | rerun gives the same rows; `retain_last => 100` keeps replay safety | integration | same module, then `PY && mise run gate:fast` | W0 | ⬜ pending |
| 05-14-T1 | 05-14 | 15 | HIST-02, HIST-05 | none | every report in the lake with offset and source on nonprod | nonprod readings | `mise run nonprod:deploy && mise run feed:publish ...` | n/a | ⬜ pending |
| 05-14-T2 | 05-14 | 15 | HIST-06 | T-05-38, T-05-40 | CronJob hardened, never two at once | render + nonprod | `mise run gate:fast && mise run nonprod:deploy` | n/a | ⬜ pending |
| 05-14-T3 | 05-14 | 15 | HIST-06 (D-03) | T-05-39, T-05-40 | rerun refuses a wrong date, holds the lock | script + browser | `fish -n ... && mise tasks ls \| rg ...`; `mise run browser:page-load` | n/a | ⬜ pending |
| 05-15-T1 | 05-15 | 16 | SC-8, SC-9, HIST-06 | T-05-43 | Constitution free of stale statements | doc check | `rg -n 'live-feed' docs/engineering-practices/CONSTITUTION.md` | n/a | ⬜ pending |
| 05-15-T2 | 05-15 | 16 | SC-8, SC-9 | T-05-43 | NONPROD and SECURITY match | doc check | `rg ... NONPROD.md && rg ... SECURITY.md && mise run gate:fast` | n/a | ⬜ pending |
| 05-16-T1 | 05-16 | 17 | SC-9, HIST-02 | none | diagram shows the flag service, the history path and the public front | render | `mise run dev:render-diagram docs/diagrams/system/position-flow.dfd.md` | n/a | ⬜ pending |
| 05-16-T2 | 05-16 | 17 | SPIKE-05, HIST-01, SC-9 | T-05-41 | no document calls the seams spike pending | doc check | `test -f .../0019-... && rg ... && rg 'ALTER TABLE' ...README.md` | n/a | ⬜ pending |
| 05-16-T3 | 05-16 | 17 | HIST-06, SC-8, SC-9 | T-05-41 | no stale statement about test mode or what is reachable | doc check | `mise run gate:fast` and the search printing nothing | n/a | ⬜ pending |
| 05-17-T1 | 05-17 | 18 | all phase IDs | T-05-42 | everything once, each check once | full gate + browser | `mise run gate:full && mise run gate:images && mise run gate:remote-images`; deploy and the four `browser:` projects | n/a | ⬜ pending |
| 05-17-T2 | 05-17 | 18 | all phase IDs | T-05-42 | every open failure fixed or accepted by the user | human decision | `rg -n '^## Dispositions' .../05-17-SUMMARY.md` | n/a | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] SeaweedFS container fixture and bucket creation in the processor's `conftest.py` (plan 05-10 Task 1)
- [ ] Trigger interval and catalog addresses settable by environment for tests (plans 05-08 Task 2 and 05-10 Task 1)
- [ ] A TCP forwarder in console-server's test support for the registry outage (plan 05-02 Task 1)
- [ ] A Flipt container fixture in the ingest's `conftest.py` for the flag tests (plan 05-04 Task 2; no stub OFREP server is built)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| SPIKE-05 measurement record | SPIKE-05 | a measurement on the server, not a pass/fail test | `05-RESEARCH.md`, "SPIKE-05: what to measure" |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
