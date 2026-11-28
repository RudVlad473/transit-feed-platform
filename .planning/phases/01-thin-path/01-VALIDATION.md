---
phase: "01"
slug: thin-path
status: validated
nyquist_compliant: false
wave_0_complete: true
created: "2026-11-27"
---

# Phase 01 — Validation Strategy

> Reconstructed from the 17 PLAN/SUMMARY files, 01-VERIFICATION.md and 01-REVIEW-TESTS.md (State B), then audited 2026-11-27 at HEAD 7bd810d plus the two test files added by this audit.

`nyquist_compliant: false` because VER-05 keeps one escalated gap (G1) and five items are manual-only (below). No requirement is MISSING without a stated reason.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest (ingest, check scripts), JUnit 5 + ArchUnit (console-server), JUnit 5 + Testcontainers (e2e), vitest (console-client), Playwright (browser, `@live`) |
| **Config file** | `services/hfp-feed-ingest/pyproject.toml`, `pyproject.toml`, `services/console-server/build.gradle.kts`, `services/console-client/vite.config.ts`, `tests/browser/playwright.config.ts` |
| **Quick run command** | `fish scripts/checks/gate.fish --fast` |
| **Full suite command** | `fish scripts/checks/gate.fish` plus `./gradlew :tests:e2e:test --rerun` |
| **Estimated runtime** | unit suites about 25 s in total; gradle check about 1 min; e2e a few minutes; fast gate about 11 min while `data/` holds the recordings (deferred-items.md) |

Per-suite commands, all re-run green in this audit:

| Suite | Command | Result |
|-------|---------|--------|
| ingest | `uv --directory services/hfp-feed-ingest run pytest -q` | 199 passed |
| check scripts | `uv run pytest scripts/checks/tests -q` | 266 passed |
| console-client | `pnpm --dir services/console-client run test` | 36 passed (33 before this audit) |
| console-server | `./gradlew :console-server:check --console=plain` | exit 0, 0 failed, 0 skipped |

e2e (5 cases) and `check_schema_regen.fish` are taken from 01-VERIFICATION.md; not re-run in this audit.

---

## Sampling Rate

- **After every task commit:** the suite of the touched module (table above)
- **After every plan wave:** `fish scripts/checks/gate.fish`
- **Before `/gsd-verify-work`:** full gate and e2e green
- **Random order, injected clock, no live network** (VER-06) hold in every suite

---

## Per-Requirement Verification Map

Task IDs were not reconstructed; rows are keyed by requirement. Status: ✅ automated and green · ⚠️ partial · 🖐 manual-only.

| Requirement | Plans | Automated evidence | Status |
|-------------|-------|--------------------|--------|
| PLAT-01 | 02, 08, 16, 17 | static: `check_workload_spec.py` on the overlays; live cold start is manual | 🖐 |
| PLAT-02, PLAT-03 | 08 | `kustomize` render plus `check_workload_spec.py`; e2e uses the same Kafka and registry images | ✅ |
| PLAT-04 | 05, 14 | `check_image_digests.py`, `test_check_image_digests.py` | ✅ |
| PLAT-05 | 01, 04, 05, 09, 14 | `check_python_pins.py`, `uv lock --check`, Gradle lockfiles | ✅ |
| PLAT-06 | 03, 04, 09, 10, 14 | `verifyKafkaClients`, `gate.fish check_pin_gate_fails` | ✅ |
| PLAT-07 | 05, 08, 16 | `check_workload_spec.py` | ✅ |
| PLAT-09 | 01, 05, 16 | `gitleaks` step of `gate.fish` | ✅ |
| EVT-01 | 07, 15 | `check_event_log_registry.py` | ✅ |
| EVT-02 | 09, 12 | `test_tracer_one_report.py`, `test_normalize.py`, `ThinPathNegativeEndToEndIT.divergentOper_stillKeysByTopicOperator` | ✅ |
| EVT-03, EVT-06 | 13, 15 | `check_event_log_registry.py` holds topics.yaml to the manifest; the chosen values are a user judgment (SPIKE-02) | ✅ (value: 🖐) |
| EVT-04 | 07 | `check_schema_regen.fish` | ✅ |
| EVT-05 | 15 | `manage_schema_registry.py check-compat` in `ThinPathStack.start()`; limit IN-09 (push baseline equals HEAD) | ✅ |
| ING-01, ING-03 | 09 | ingest suite, `ThinPathEndToEndIT` | ✅ |
| SERVE-01 | 10, 16 | `VehicleStreamBroadcasterTest`, `VehicleStreamControllerTest`, e2e, `gate.fish check_exposed_services` | ✅ |
| SERVE-02, SERVE-03 | 11, 16, 17, 18 | vitest (53 after plan 01-18), `tests/browser/cluster-smoke.spec.ts` (9 `@live` tests, need the cluster); live look is manual | ✅ (live: 🖐) |
| SERVE-10 | 18 | trail logic: `vehicleStore.test.ts` (trail cases, window, `maxPoints`, non-finite time), `useVehicleStream.test.ts` (trails and playhead anchor), `trailPlayhead.test.ts`; browser: tilt and zoom, the trips layer compiled in the page, no console error or policy violation (3 `@live` tests); trail fading, trail geometry and the head dot are seen in screenshots only | ⚠️ (look: 🖐) |
| CONTRACT-01 | 07, 11 | `PushContract` in `VehicleStreamControllerTest` and e2e | ✅ |
| VER-01 | 04, 10 | `ArchitectureTest`, `NullMarkedPackagesTest`, `verifyClosedSetRule`, Checkstyle | ✅ |
| VER-02 | 02, 09 | `mypy --strict`, ruff rules in `pyproject.toml` | ✅ |
| VER-03 | 05, 14 | `check_test_map.py` | ✅ |
| VER-04 | 09, 10 | 3 FAILs of 01-REVIEW-TESTS.md fixed in 268644b; its warnings not each accepted or fixed | ⚠️ |
| VER-05 | 09, 10 | ingest and checks above 3:1; console layers: G2 and G3 (part) filled below, G1 escalated | ⚠️ |
| VER-06 | 04, 09, 12, 14 | random-order config, `--disable-socket`, injected clocks | ✅ |
| SPIKE-01 | 03 | `docs/spikes/C-015-ingest-libraries.md` read; pins checked by `check_python_pins.py` | ✅ |
| SPIKE-02 | 06, 13 | no test can pass it; ran 6 of 12 cells, no count met the 10 s bar | 🖐 |
| ACC-01 | 12, 16, 17 | `ThinPathEndToEndIT` + `ThinPathNegativeEndToEndIT` (5 of 5 per 01-VERIFICATION.md) | ✅ |

---

## Tests added by this audit (VER-05, console layers)

| Gap | Test | Flipped line (restored, re-read green) |
|-----|------|----------------------------------------|
| G2: non-GET to the stream returns 405, `Allow` names GET, no event-stream body | `VehicleStreamControllerTest.stream_nonGetRequest_isRejectedWith405AndNoSubscriber` (POST, PUT, DELETE) | `VehicleStreamController.java`: `@GetMapping(path=...)` to `@RequestMapping(path=...)`. Went red by a hang (a POST opened a never-ending stream, the test JVM was killed), not by an assertion; not repeated |
| G3 (part): malformed JSON dropped, later messages apply; `EventSource` closed on unmount; snapshot only on the 1 s tick | `useVehicleStream.test.ts` (3 tests) | `useVehicleStream.ts`: removed `return;` after the warn (malformed test red); commented `source.close();` (unmount test red); `if (changed)` to `if (!changed)` (tick and malformed tests red) |

Caveats: the test name says "NoSubscriber" but the body asserts no subscriber effect only through the status, headers and body; it does not read the subscriber count. The `EventSource` in `useVehicleStream.test.ts` is a hand-written stand-in because jsdom has none.

## Wave 0 Requirements

Existing infrastructure covers all phase requirements. No framework install needed.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| G1: an undeserializable Kafka record is skipped and the next record still arrives | VER-05 | `VehiclePositionConsumer.pollOnce` is private and builds its own `KafkaConsumer`; console-server has no broker or injection seam, and a fake consumer would test the fake | Either add a poison-pill case to `tests/e2e` (produce foreign bytes, then a valid record, assert the valid one arrives) or give the consumer a seam. No test written |
| Client stream error and reconnect | VER-05 | `useVehicleStream.ts` defines no `onerror` or reconnect logic; only the browser's native `EventSource` retry exists | Nothing to assert until the client defines the behaviour |
| One-command cold start | PLAT-01 | 6 to 14 minutes, about 3 GB of the 8 GB host | `fish scripts/cluster/up_cluster.fish`; expect exit 0, six pods 1/1 Running, last line `console: http://127.0.0.1:18473`, readiness 200 |
| The page in a normal browser | SERVE-02, SERVE-03 | the only evidence is headless software-WebGL Chromium and a screenshot | Open `http://127.0.0.1:18473` against a running cluster: Helsinki basemap, vehicle dots shifting, attribution line readable, table matching |
| G4: trails fade from a dark head to a faint tail, follow the streets, and the vehicle dot sits at the head of its trail | SERVE-10 | nothing in the page exposes opacity or trail geometry; a golden-image check needs a pinned tile source and a replayed feed, and the live feed and live tiles move | Open `http://127.0.0.1:18473` against a running cluster and watch for a minute at zoom 14: tilted map, extruded buildings, a tapering trail behind each dot (`01-18-SUMMARY.md` records what `look-48s.png` showed) |
| Partitions=1 and 2-day retention | EVT-03, EVT-06, SPIKE-02 | the count rests on a user judgment, not a measured pass | Record accept or reject (suggested override in 01-VERIFICATION.md) |
| Pre-commit hook not enabled | PLAT-04 | `git config core.hooksPath` is unset; enabling it is the user's call | `git config core.hooksPath .githooks`, or record that it stays off (fast gate is about 11 min while `data/` holds recordings) |

---

## Validation Sign-Off

- [x] All requirements have an automated check or a stated manual-only reason
- [x] No watch-mode flags
- [x] Wave 0 covers all MISSING references (none)
- [ ] Sampling continuity and feedback latency under a set bound: the fast gate takes about 11 minutes, not bounded here
- [ ] `nyquist_compliant: true`: not set, see the header

**Approval:** pending

## Validation Audit 2026-11-27

| Metric | Count |
|--------|-------|
| Gaps found | 3 |
| Resolved | 2 |
| Escalated | 1 |

## Validation Audit 2026-11-28

| Metric | Count |
|---|---|
| Gaps found | 1 |
| Resolved | 0 |
| Escalated | 1 |
