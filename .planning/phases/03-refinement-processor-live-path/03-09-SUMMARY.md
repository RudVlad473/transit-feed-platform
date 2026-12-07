---
phase: 03-refinement-processor-live-path
plan: 09
subsystem: refinement-processor
tags: [prometheus, structured-streaming, observe, streamingquerylistener, kustomize, k3d, healthz]
requires:
  - phase: 03-refinement-processor-live-path
    provides: plan 08 (the streaming job and its image), plan 06 (the Clean topic and subject), plan 07 (DropReason)
provides:
  - "position_reports_dropped_total{reason}: one series per DropReason, every reason at 0 from the start, no topic of dropped reports (D-08)"
  - "/healthz/live, /healthz/ready and /metrics on one port (8080), started before Spark"
  - "deploy/base/refinement-processor, Service refinement-processor-metrics, Prometheus job refinement-processor"
  - "one cluster deploy that brings the processor up and advances the Clean topic on the live feed"
affects: [03-10, 03-12, refinement-processor]
status: complete
plan_head_before: 4ca1995585596e1d105c6e64da231568706446c7
plan_head_after: 33b60ad29f0026eb0eaded5d8c7197bf2601409b
actuals:
  tokens: 10838
  tasks: 2
  commits: 3
tech-stack:
  added: []
  patterns:
    - "the use case counts drops with DataFrame.observe (undecodable before the decodable filter, the four rule reasons before the filter on kept rows); the adapter reads every observed field named like a DropReason, so it does not know the observation names"
    - "Platform, raw_report and the fixtures live in conftest.py so a test module can run a processor of its own and assert absolute counts"
key-files:
  created:
    - services/refinement-processor/src/refinement_processor/health.py
    - services/refinement-processor/src/refinement_processor/log.py
    - services/refinement-processor/src/refinement_processor/adapters/drop_metrics.py
    - services/refinement-processor/src/refinement_processor/adapters/health_server.py
    - services/refinement-processor/src/refinement_processor/tests/test_health.py
    - services/refinement-processor/src/refinement_processor/tests/test_log.py
    - services/refinement-processor/src/refinement_processor/tests/test_drop_metrics.py
    - services/refinement-processor/src/refinement_processor/tests/test_drop_metrics_integration.py
    - deploy/base/refinement-processor/deployment.yaml
    - deploy/base/refinement-processor/kustomization.yaml
    - deploy/base/refinement-processor/serviceaccount.yaml
    - deploy/base/refinement-processor/service-metrics.yaml
  modified:
    - services/refinement-processor/src/refinement_processor/__main__.py
    - services/refinement-processor/src/refinement_processor/application/clean_live_positions.py
    - services/refinement-processor/src/refinement_processor/settings.py
    - services/refinement-processor/src/refinement_processor/tests/conftest.py
    - services/refinement-processor/src/refinement_processor/tests/test_cleaning_integration.py
    - services/refinement-processor/pyproject.toml
    - services/refinement-processor/README.md
    - deploy/overlays/local/3-services/kustomization.yaml
    - deploy/base/prometheus/prometheus.yml
    - scripts/cluster/deploy/image_import.fish
    - scripts/cluster/lifecycle/up.fish
    - docs/engineering-practices/CONSTITUTION.md
key-decisions:
  - "An idle event makes the processor ready as well as a progress event, so a quiet topic never keeps the startup probe from passing; the integration case reads a processor that was published nothing and finds it ready and live."
  - "The health and metrics server starts before the Spark session, so the startup probe reaches a port while the JVM boots; liveness is held off by the startup probe, which allows 5 minutes."
  - "The counters case runs on a processor of its own (a second test module), because the other module's container is restarted by one case and shares Vehicles' drops with the rest, so no absolute count holds there."
  - "memory request and limit are the spike's 2Gi and 2Gi, CPU 500m and 2; the preflight warning rises from 3,500 to 5,548 MB (3,500 plus 2,048)."
requirements-completed: [CLEAN-01]
duration: "about 44 min wall (start 2026-12-06T17:53Z, end 18:37Z), most of it two integration runs, one RED run of 4.4 min, a 6 min deploy and the 8.4 min browser spec"
completed: 2026-12-06
coverage:
  - id: D1
    description: "Every dropped report is counted under exactly one reason and exposed as position_reports_dropped_total{reason}"
    requirement: CLEAN-01
    verification:
      - kind: integration
        ref: "refinement_processor/tests/test_drop_metrics_integration.py#test_one_report_dropped_for_each_reason_is_counted_once_under_that_reason"
        status: pass
      - kind: unit
        ref: "refinement_processor/tests/test_drop_metrics.py"
        status: pass
    human_judgment: false
  - id: D2
    description: "The processor reports ready and live without data, and not live after the timeout or a stopped query"
    requirement: CLEAN-01
    verification:
      - kind: unit
        ref: "refinement_processor/tests/test_health.py"
        status: pass
      - kind: integration
        ref: "refinement_processor/tests/test_drop_metrics_integration.py#test_a_processor_that_has_seen_no_report_is_ready_live_and_counts_zero"
        status: pass
    human_judgment: false
  - id: D3
    description: "One cluster deploy brings up refinement-processor and its end offset on the Clean topic advances on the live feed; Prometheus returns one series per reason"
    requirement: CLEAN-01
    verification:
      - kind: other
        ref: "fish scripts/cluster/cluster.fish run -- fish scripts/cluster/cluster.fish up; the rollout and offset command prints clean 43092 -> 60083 and clean-log-advances"
        status: pass
      - kind: e2e
        ref: "playwright test cluster-smoke.spec.ts --grep-invert 'a building tile already received': 11 passed"
        status: pass
    human_judgment: false
---

# Phase 3 Plan 09: Drop counters, health and the deploy Summary

The processor now counts every report it drops under exactly one of five reasons (`position_reports_dropped_total{reason}`), answers `/healthz/live`, `/healthz/ready` and `/metrics` on one port, and runs in the local cluster, where the Clean topic's end offset advanced from 43,092 to 60,083 in 30 s on the live feed and Prometheus holds one series per reason.

## TDD record

- **RED, commit 80e7397.** Stubs that answer nothing (`HealthState`, `DropMetrics`, `log_event`) and the new cases. The unit run: `20 failed, 40 passed`; the failures I read were assertions (`[None, None, None, None, None] == [0.0, ...]`, `assert 0 == 1` on the log line), not import or fixture errors. The integration case `test_a_processor_that_has_seen_no_report_is_ready_live_and_counts_zero` was run against the image of plan 08, which has no server: the first run was an ERROR at fixture setup (the fixture called `pytest.fail`), which is not a RED, so the fixture was changed to return status 0 for no answer. The second run: `1 failed, 1 deselected in 262.41s`, `assert 0 == 200` on the `ready` answer. That RED is infrastructure-shaped, like plan 08's: the image had no server at all. `gsd_run check tdd-red-evidence` was not run.
- **The counters case was not run in RED.** It needs the same server, so it would fail at the same wait; I did not spend the 4 minutes. It was not run against a mutant either, so the direction "fails without the counting" is shown only for the `DropMetrics` unit cases (they failed against the stub) and not for the integration case.
- **GREEN, commit ebcb7de.** Unit: `60 passed, 10 deselected`. Integration, both modules, random order: `10 passed, 60 deselected in 141.06s` on the first run, including the counters case asserting exactly `{duplicate: 1, not_newer: 1, same_position: 1, impossible_jump: 1, undecodable: 1}` as absolute values. The plan's task 1 chain printed `counters-ok` (`60 passed`, `10 passed in 137.84s`, `3 kept, 0 broken`).
- **REFACTOR.** None.

## Accomplishments

- **Task 1.** `start_cleaning` observes the undecodable count before `filter(decodable)` and the four rule counts on the decided frame before `filter(drop_reason is null)`. `DropMetrics(StreamingQueryListener)` adds every observed field named like a `DropReason` to `position_reports_dropped_total{reason}` (every reason created at 0), marks the health state on progress and idle events, and marks it stopped and logs on termination. `HealthState(clock, liveness_timeout)` is ready after the first progress or idle event, live while the last one is at most 120 s old on the injected clock, and neither after the query stopped. `adapters/health_server.py` is a stdlib server: `/metrics` is `generate_latest` with the client's content type (`text/plain; version=1.0.0; charset=utf-8`), every other path is the health answer. `log.py` is one JSON line per event with a `LogEvent` StrEnum. `__main__` starts the server before Spark. The README states the health and metrics endpoints and two limits (a replayed micro-batch can count twice; counters restart at 0 with the process).
- **Task 2.** `deploy/base/refinement-processor/` (Deployment: 1 replica, Recreate, own ServiceAccount, `enableServiceLinks: false`, `refinement-processor:dev` with `imagePullPolicy: Never`, `envFrom` a generated ConfigMap, `emptyDir`s of 512Mi for `/tmp` and the checkpoint, 500m/2 CPU and 2Gi/2Gi, startup probe on `/healthz/ready` for 300 s, readiness and liveness probes; ClusterIP Service `refinement-processor-metrics` on 8080). The base is in the `3-services` overlay. Prometheus job `refinement-processor`, 15 s, keeps only `position_reports_dropped_total`. `up.fish` waits for both topics, restarts the processor onto a rebuilt image, waits for its rollout, names it in the header and warns under 5,548 MB; `image_import.fish` imports the image.

## Verification (what was run and read)

| Check | Result |
| --- | --- |
| `kustomize build deploy/overlays/local/3-services` into `check_workload_spec.py` | `checked 3 workloads`, `workload-ok` |
| `fish scripts/cluster/cluster.fish run -- fish scripts/cluster/cluster.fish up` | exit 0, `up in 360 s`; pods listed, `refinement-processor-795b8b8b8b-5k94x 1/1 Running 0` |
| rollout and Clean offset command | `deployment "refinement-processor" successfully rolled out`, `clean 43092 -> 60083`, `clean-log-advances` |
| Prometheus service proxy, `position_reports_dropped_total` | five series, job `refinement-processor`, one per reason (duplicate 30588, not_newer 1079, same_position 25450, impossible_jump 112, undecodable 0 at the read) |
| pod after about 15 min | restarts 0; `rg -c ERROR` over its log found no line; the log holds `query_started` and `processor_started` |
| `playwright test cluster-smoke.spec.ts --grep-invert "a building tile already received"` | `11 passed (8.4m)`, exit 0 |
| `fish scripts/checks/gate.fish --fast` | exit 0, 33 PASS, no FAIL (including trivy config over the rendered overlays, workload-services, promtool, exposed-services, service-accounts, import-linter-refinement-processor) |
| ruff check and format, mypy over `src/refinement_processor`, lint-imports | clean; `Success: no issues found in 31 source files`; `3 kept, 0 broken` |

### Memory against the 1.5 GB bar (D-10, the extra check)

Read on the deployed pod after it had run with the live feed, pod start 2026-12-06T18:21:02Z, readings at 18:34:16Z and 18:36:16Z.

| Reading | Bytes | Against 1,500,000,000 |
| --- | --- | --- |
| `/sys/fs/cgroup/memory.peak` in the container (both readings) | 1,449,684,992 | below, 50.3 MB (3.3%) of margin |
| Prometheus `max_over_time(container_memory_working_set_bytes{namespace="hsl-platform",pod=~"refinement-processor.*",container!=""}[10m])` | 1,416,884,224 at 18:34:16Z, 1,416,986,624 at 18:36:16Z | below, about 83 MB |
| cgroup `memory.current` | 1,438,564,352, then 1,425,715,200 | for reference |

Neither figure is above the bar, so this is not a finding of an exceeded bar; the margin is thinner than SPIKE-06's 160 to 185 MB (11 to 12%). The peak did not move between the two readings two minutes apart. Limits of this reading: the pod's age was 13 to 15 minutes by the node clock, but the cluster was closed (paused) between the end of `up` and `cluster.fish open`, and I did not measure how long, so the time under live load is somewhat shorter than the age and not exactly known, though the 8.4-minute browser spec ran against the live feed inside it; both figures include page cache charged to the cgroup; the peak was read once per reading, not as a series; one run, no longer test, so growth over hours is not known. I did not tune anything.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Platform, helpers and fixtures moved from `test_cleaning_integration.py` to `conftest.py`**
- **Found during:** Task 1 (designing the counters case)
- **Issue:** the existing module's processor is shared by all its cases and restarted by one, and other cases drop reports too, so no absolute count holds on it, and the plan asks for exactly 1 per reason. A second module needs the same `Platform`.
- **Fix:** `Platform`, `raw_report`, `key_of`, the constants and the `platform` fixture moved to `conftest.py` unchanged except the constant `TIMEOUT_SECONDS` (30) became `REPORT_TIMEOUT_SECONDS`, since conftest has its own `TIMEOUT_SECONDS` (60). The processor fixture publishes the health port. The new module `test_drop_metrics_integration.py` starts its own processor.
- **Commit:** 80e7397

**2. [Rule 2 - Missing coverage] Two unit modules beyond the plan's file list**
- `tests/test_drop_metrics.py` (the listener with stand-in events: zero at the start, counts added per reason, later batches added, a batch that observed nothing, progress and idle make it ready) and `tests/test_log.py` (one line, and a hostile value stays inside it, copied in shape from the ingest's). The integration case alone would not show a batch with no observed metrics.
- **Commit:** 80e7397

**3. [Rule 3 - Blocking] Import contracts follow the new modules**
- `health` and `log` joined `exhaustive_ignores` (plan 08 said the plan that adds the modules adds the names), and `adapters.drop_metrics` and `adapters.health_server` joined the independence contract. `lint-imports` reads `3 kept, 0 broken`. The planted-violation check of plan 08 was not repeated for the new names.
- **Commit:** 80e7397, ebcb7de

**4. [Rule 2 - Constitution sync] Statements the deploy changed**
- CONSTITUTION.md: the processor's port, Service and kept metric beside the console-server's, and the preflight warning (5,548 MB, with how it is made up). `up.fish` header lists the processor and the two topics, the warning text says about 5 GB, `image_import.fish` states the measured import time (75 s for four images) in place of the old "about 55 s for the three".
- **Commit:** 33b60ad

**Total deviations:** 4 auto-fixed (2 Rule 3, 2 Rule 2). **Impact:** none on the plan's goals; the test layout changed.

### Other notes

- **`scripts/checks/gate.fish` is modified in the working tree but is not mine.** A `check_no_ignored_source` step appeared during the plan (not by me; I did not touch the file). It is uncommitted and I left it, with `.planning/state.json` and the `.dispatch/` directory. The `gate.fish --fast` run above ran with it present.
- **The preflight warning now fires on this host.** The deploy printed `available memory: 3619 MB` and `WARNING: under 5548 MB available`; the host is a 8.9 GB WSL VM with the stack already running (5.4 GB used before the deploy). The warning is a warning, not a refusal, and the deploy succeeded; it is the plan's number, but it will fire on every deploy from this host.
- **`cluster.fish open` was used to hold the cluster for the memory reading and was closed after** (`paused: cluster hsl is closed`).
- **Counters of a replayed batch.** Stated in the README as a limit; not tested.
- **Owed by the phase verification step, none run here:** `/review-tests --depth full` over `test_health.py`, `test_log.py`, `test_drop_metrics.py`, `test_drop_metrics_integration.py` (and the moved `conftest.py`), `/rushmore review` and `/review-comments` over the phase diff, and `rushmore update` before shipping (this plan changed deploy config, a lint-contract list and the gate's neighbours). Rule 4 of review-tests: no function of `domain/cleaning_rules.py` was changed by this plan.

## Known Stubs

None. (The stubs of the RED commit are replaced in ebcb7de.)

## Threat Flags

None beyond the plan's register. T-03-21: the port is ClusterIP only and serves counts and one-word health answers; `exposed-services` in the gate passed. T-03-22: the Deployment takes the hardened-workload component through the overlay (no service account token, read-only root filesystem, uid 10001) and `trivy config` in `gate.fish --fast` passed. T-03-23: the limit is the spike's 2Gi and the preflight number is raised; the measured peak is 1,449,684,992 bytes against the pod's 2,147,483,648. T-03-SC: no package was installed (`prometheus-client` was already a dependency; `uv lock --check` passed in the gate).

## Self-Check: PASSED

- Files found: `health.py`, `log.py`, `adapters/{drop_metrics,health_server}.py`, `tests/{test_health,test_log,test_drop_metrics,test_drop_metrics_integration}.py`, `deploy/base/refinement-processor/{deployment,kustomization,serviceaccount,service-metrics}.yaml`.
- Commits 80e7397, ebcb7de and 33b60ad are ancestors of HEAD.

## Review warnings (rushmore review, phase 03, partial coverage: about 100 of 216 files)

- W2: `health` and `settings` are in `exhaustive_ignores`, so no contract limits their imports.
- W9: `test_drop_metrics.py` casts `SimpleNamespace` stand-ins to the progress event, with no Override under EP-01.
- W10: `test_liveness_expires_again_after_the_last_event` has several acts.
