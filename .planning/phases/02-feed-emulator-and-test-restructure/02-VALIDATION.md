---
phase: "2"
slug: "feed-emulator-and-test-restructure"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-03"
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Source: `02-RESEARCH.md`, "Validation Architecture", with D-10 applied (service integration tests run against real dependencies).

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Ingest: pytest 9.2.0, pytest-randomly, pytest-socket, Hypothesis 6.170.27, testcontainers 4.15.0. Server: JUnit 6 through Gradle, ArchUnit 1.5.1, jetCheck 0.3.0, Testcontainers 2.0.5. Browser: Playwright 1.65.1, fast-check 4.11.0. Repository checks: pytest |
| **Config file** | `services/hfp-feed-ingest/pyproject.toml`, `services/console-server/build.gradle.kts`, `tests/browser/playwright.config.ts`, root `pyproject.toml` |
| **Quick run command** | `uv --directory services/hfp-feed-ingest run pytest` or `./gradlew :console-server:test --tests '<class>' --rerun` |
| **Full suite command** | `fish scripts/checks/gate.fish --full`, then `fish scripts/cluster/with_cluster.fish -- fish scripts/cluster/run_stack_tests.fish` |
| **Estimated runtime** | Not measured. Plans 03, 07 and 09 record the integration and stack run times |

No suite was run during research or planning.

---

## Sampling Rate

- **After every task commit:** the task's own `<automated>` command, with the flip, red, restore, green step for each added test
- **After every plan wave:** the touched service's suite; `gate.fish --fast` after manifest or script changes
- **Before `/gsd-verify-work`:** full suite command green
- **Max feedback latency:** not measured. Stack and cluster commands take minutes by nature; the quick run commands need no cluster

---

## Per-Task Verification Map

"Cluster" commands run through `fish scripts/cluster/with_cluster.fish -- ...`. "W0" marks a test file the task itself creates.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 01 | 1 | EMU-02 | T-02-01 | artifacts re-resolved before approval | check | registry query printing `resolved-ok` | n/a | ⬜ pending |
| 02-01-02 | 01 | 1 | EMU-02 | T-02-SC | human approval before any install | manual | checkpoint, blocking-human | n/a | ⬜ pending |
| 02-01-03 | 01 | 1 | EMU-02 | T-02-04 | flag off by default, check restores on exit | unit, e2e | `uv --directory services/hfp-feed-ingest run pytest -q`; cluster tracer printing `tracer-ok`, `restored-ok` | ✅ extends | ⬜ pending |
| 02-16-01 | 16 | 3 | EMU-02 | T-02-41, T-02-42 | runs only against the test broker, then restores | cluster | `ran-in-test-mode`, `restored-ok` | n/a | ⬜ pending |
| 02-02-01 | 02 | 2 | EMU-02 | T-02-07 | delivery wait still ends liveness | unit | `... pytest src/hfp_feed_ingest/tests/test_health.py` | ✅ extends | ⬜ pending |
| 02-02-02 | 02 | 2 | EMU-02 | T-02-08 | only console-server exposed | static | `fish scripts/checks/gate.fish --fast` | ✅ | ⬜ pending |
| 02-02-03 | 02 | 2 | EMU-02 | T-02-06 | real overlays never carry test mode | check test | `uv run pytest scripts/checks/tests/test_check_test_mode.py` | ❌ W0 | ⬜ pending |
| 02-03-01 | 03 | 2 | VER-12 | T-02-09 | pinned images and locked deps | integration | `./gradlew :console-server:test --tests '*VehiclePositionConsumerIT' --rerun` | ❌ W0 | ⬜ pending |
| 02-03-02 | 03 | 2 | VER-12 (SC6) | T-02-10, T-02-11 | foreign bytes do not stop the stream | integration | same command | ❌ W0 | ⬜ pending |
| 02-03-03 | 03 | 2 | VER-12 | — | N/A | property | `./gradlew :console-server:test --tests '*RecentPositionsPropertyTest' --rerun -PpropertySeed=1` | ❌ W0 | ⬜ pending |
| 02-04-01 | 04 | 3 | VER-12 | T-02-12 | crash reproduced before the fix | property | `... pytest src/hfp_feed_ingest/tests/test_ingest_properties.py` (red) | ❌ W0 | ⬜ pending |
| 02-04-02 | 04 | 3 | VER-12 | T-02-12 | crafted input is dropped | unit, property | `uv --directory services/hfp-feed-ingest run pytest -q` | ✅ extends | ⬜ pending |
| 02-05-01 | 05 | 4 | EMU-02 | T-02-15 | a deploy ends on the live feed | cluster | `up_cluster.fish` through the wrapper | n/a | ⬜ pending |
| 02-05-02 | 05 | 4 | EMU-02 | T-02-17 | forward on loopback only | cluster | `healthy-in-test-mode`, `idle-not-restarted`, `restored-ok` | n/a | ⬜ pending |
| 02-05-03 | 05 | 4 | EMU-02, VER-11 | T-02-16 | restore on failure and interrupt, shown after a marker from inside test mode | cluster | `failure-propagated`, `interrupted-in-test-mode`, `restored-ok`, `lock-refused` | n/a | ⬜ pending |
| 02-06-01 | 06 | 5 | EMU-01 | T-02-18 | invalid scenarios refused | unit | `uv run pytest scripts/feed/tests -q` | ❌ W0 | ⬜ pending |
| 02-06-02 | 06 | 5 | EMU-01 | T-02-19 | N/A | cluster | dry run `ten-messages`; stack `counts-ok` | ❌ W0 | ⬜ pending |
| 02-07-01 | 07 | 6 | VER-11 | T-02-22 | bounded heap in the broker pod | spike | temporary probe spec | ❌ W0 | ⬜ pending |
| 02-07-02 | 07 | 6 | VER-11 | T-02-21 | argument arrays, no shell | e2e | `run_stack_tests.fish` through the wrapper | ❌ W0 | ⬜ pending |
| 02-07-03 | 07 | 6 | VER-11 | T-02-23 | live feed restored | e2e | same command, `restored-ok` | ❌ W0 | ⬜ pending |
| 02-08-01 | 08 | 7 | VER-11 | T-02-24 | locked, scanned dependency | property e2e | `run_stack_tests.fish` through the wrapper | ❌ W0 | ⬜ pending |
| 02-08-02 | 08 | 7 | VER-11 | — | N/A | property e2e | same with `FAST_CHECK_SEED=1` | ❌ W0 | ⬜ pending |
| 02-09-01 | 09 | 8 | VER-12 | T-02-26 | pinned images and ryuk | integration | `uv --directory services/hfp-feed-ingest run pytest -m integration` | ❌ W0 | ⬜ pending |
| 02-09-02 | 09 | 8 | VER-12 | T-02-12 | crash input survives against the real broker | integration | same command; plain `pytest` shows deselected | ❌ W0 | ⬜ pending |
| 02-10-01 | 10 | 9 | VER-13 | T-02-29, T-02-30 | breaking schema fails | check | `fish scripts/checks/check_schema_compat.fish` | ❌ W0 | ⬜ pending |
| 02-10-02 | 10 | 9 | VER-13 | T-02-31 | base ref through env | static | `gate.fish --images`; `actionlint` | ✅ | ⬜ pending |
| 02-11-01 | 11 | 10 | VER-13 | T-02-32 | every old assertion has a home | suite | service suites, compat check, stack run | ✅ | ⬜ pending |
| 02-11-02 | 11 | 10 | VER-13 | T-02-33 | no leftover exemption | suite, build | checks tests, `:console-server:check`, image build | ✅ | ⬜ pending |
| 02-11-03 | 11 | 10 | VER-13 | — | N/A | static | `rg` gates printing `refs=0`, `prose=0` | ✅ | ⬜ pending |
| 02-12-01 | 12 | 11 | VER-12 | T-02-34 | mypy boundary check still binds | unit | ingest `pytest`, `mypy` | ✅ | ⬜ pending |
| 02-12-02 | 12 | 11 | VER-12 | T-02-35 | wrong import fails | static | `lint-imports`, run on a violation too | ❌ W0 | ⬜ pending |
| 02-12-03 | 12 | 11 | VER-12 | — | N/A | integration | `pytest -m integration`, image build | ✅ | ⬜ pending |
| 02-13-01 | 13 | 12 | VER-12 | T-02-36 | slot released, streams ended | unit | `... --tests '*VehicleStreamLifecycleTest' --rerun` | ❌ W0 | ⬜ pending |
| 02-13-02 | 13 | 12 | VER-12 | T-02-37 | history not pushed live | integration | `... --tests '*VehiclePositionDispatchTest' --rerun` | ❌ W0 | ⬜ pending |
| 02-14-01 | 14 | 13 | VER-12 | T-02-38 | one place converts foreign data | unit, property | `./gradlew :console-server:test --rerun` | ❌ W0 | ⬜ pending |
| 02-14-02 | 14 | 13 | VER-12 | T-02-38, T-02-39, T-02-43 | wrong dependency fails the build; behaviour unchanged by the move | ArchUnit | `./gradlew :console-server:check`, three suite runs | ✅ extends | ⬜ pending |
| 02-15-01 | 15 | 14 | VER-13 | — | N/A | static | records check printing `records-ok` | ✅ | ⬜ pending |
| 02-15-02 | 15 | 14 | VER-13, EMU-02 | T-02-40 | ends on the live feed | full | `gate.fish --full`, `--images`, `--remote-images`, stack and live specs | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

The research's gaps, each created by the plan named, before anything depends on it:

- [ ] Human approval of hypothesis, import-linter, testcontainers, fast-check, jetCheck, testcontainers-kafka and the broker image — plan 01
- [ ] Event-log reading with Kafka's tools in the pod — first run in plan 01, helper and heap check in plan 07
- [ ] `services/hfp-feed-ingest/conftest.py` (printed seed) and `.hypothesis/` ignored — plan 04
- [ ] Gradle `property.seed` and its printed line — plan 03
- [ ] Spike: read the trails layer from the page — plan 07, before any browser assertion
- [ ] Spike: time of one stack run — plan 07, before the generated run count (plan 08)
- [ ] Spike: memory and start time of the test containers — plans 03 and 09
- [ ] Baseline flake rate of `:console-server:test` and tests for the untested code the move touches — plan 13

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Approval of new packages and images | EMU-02 | a person decides what is installed | plan 01, Task 2 |
| Manual play in test mode (D-01) | EMU-01, EMU-02 | visual judgment | plan 06, Task 2 `<human-check>` |
| Test rigor, engineering preferences and comments over the phase diff | VER-12 | project CLAUDE.md review steps | `/review-tests --depth full`, `/rushmore review` with the preset path, `/review-comments` |
| Main gate workflow on GitHub | VER-13 | nothing is pushed by this phase; no workflow run is claimed | read the run after the user pushes; check branch protection for the removed workflow |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies (the approval checkpoint is manual)
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency measured and recorded
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

**Audit of 2026-12-04:** no requirement lacks a test. The audit reran nothing, so the per-task status column and the checklists above are left as planned; results are in each plan's SUMMARY. Failing at the end of the phase (02-15-SUMMARY): `gate.fish --remote-images` and one live browser spec on building tiles. Held by no test: the testcontainers ryuk registration workaround (02-09).

## Validation Audit 2026-12-04

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
