---
phase: 04-live-map-hardening
plan: 06
subsystem: ingest
tags: [python, prometheus, metrics, kubernetes]

requires:
  - phase: 04-live-map-hardening (plan 05)
    provides: "the Reject and Ignore ports and the DeadLetter record"
provides:
  - "rejected_total{reason} and ignored_total{event_type} on the ingest, every label of both closed sets at 0 from the start"
  - "/metrics on port 8080, and a Content-Type on every health answer"
  - "ClusterIP Service hfp-feed-ingest-metrics and the Prometheus scrape job hfp-feed-ingest"
affects: [04-17, 04-20]

actuals:
  tokens: 6966
  tasks: 2
  commits: 2
plan_head_before: 4766fa89f31011d269226cbf010279bb6334dd4a
plan_head_after: 5c0590492460f97f6a0679c4a991c5e12e10adb9

tech-stack:
  added: ["prometheus-client==0.26.0 (ingest; already locked for refinement-processor)"]
  patterns:
    - "An HTTP handler is built by a function apart from its server, so a test drives it over an in-memory connection"

key-files:
  created:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/ingest_metrics.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/tests/test_ingest_metrics.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/tests/test_health_server.py
    - deploy/base/hfp-feed-ingest/service-metrics.yaml
  modified:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/health_server.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/__main__.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/dead_letter.py
    - deploy/base/prometheus/prometheus.yml
    - docs/engineering-practices/CONSTITUTION.md

key-decisions:
  - "DeadLetter.reason reads the stored reason header back, so the Reject port keeps its one argument"

patterns-established:
  - "A count taken at a port is composed in __main__: the adapters stay independent"

requirements-completed: [ING-02, ING-04]

coverage:
  - id: D1
    description: "Both counters count by label, and the six reasons and 14 unwanted types are exported at 0 before any message"
    requirement: "ING-04"
    verification:
      - kind: unit
        ref: "services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/tests/test_ingest_metrics.py"
        status: pass
    human_judgment: false
  - id: D2
    description: "/metrics answers in the Prometheus text format, and a health path keeps its status and names a content type"
    requirement: "ING-04"
    verification:
      - kind: unit
        ref: "services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/tests/test_health_server.py"
        status: pass
    human_judgment: false
  - id: D3
    description: "A Rejected message raises rejected_total on the running service"
    requirement: "ING-04"
    verification:
      - kind: integration
        ref: "tests/test_service_integration.py#test_a_rejected_message_is_counted_on_the_metrics_path"
        status: pass
    human_judgment: false
  - id: D4
    description: "An Ignored message raises ignored_total on the running service"
    requirement: "ING-02"
    verification: []
    human_judgment: true
    rationale: "The counter is unit tested and wired as ignore=metrics.count_ignored, but the vp subscription delivers no unwanted type, so no process-level case exists"
  - id: D5
    description: "Prometheus scrapes the two counters through the ClusterIP Service"
    requirement: "ING-04"
    verification:
      - kind: other
        ref: "gate.fish --fast (promtool, exposed-services, workload-services, trivy-config)"
        status: pass
    human_judgment: true
    rationale: "The manifests render and pass the checks, but nothing was deployed; plan 17 takes the live reading"

duration: 7min
completed: 2026-12-07
status: complete
---

# Phase 4 Plan 06: Ingest outcome counters Summary

**The ingest now counts Rejected messages by reason and Ignored ones by event type, serves both on `/metrics`, and has the ClusterIP Service and scrape job for Prometheus; nothing is deployed yet.**

## Performance

- **Duration:** about 7 min
- **Started:** 2026-12-07T21:10:15Z
- **Completed:** 2026-12-07T21:16:14Z (last task commit)
- **Tasks:** 2
- **Files modified:** 15

## Accomplishments

- `rejected_total{reason}` and `ignored_total{event_type}`; `ARR` and `DEP`, Ignored only for now, get a series when one arrives.
- `/metrics` on the health port, and `Content-Type` on every answer.
- Service `hfp-feed-ingest-metrics` and a scrape job that keeps the two counters only.

## Task Commits

1. **Task 1: count and serve the outcomes** - `2ff7674` (feat)
2. **Task 2: Service and scrape job** - `5c05904` (feat)

## Test direction checked

- The 7 new unit cases failed against stub bodies, each on its assertion, then passed.
- The integration case failed with `/metrics` served but Rejected not counted (`0.0 == 0.0 + 1`), then passed.

## Verification

- Ingest unit suite: 287 passed. Integration suite: 12 passed. `mypy`: no issues. `lint-imports`: 6 kept.
- `uv lock --check`: passed. `osv-scanner` on `uv.lock`, run by hand since `--fast` has no OSV step: no issues.
- `gate.fish --fast`: 34 steps passed before each commit.
- The four `grep` acceptance criteria each counted 1.
- No browser spec was run: none reads the ingest's metrics Service or the scrape job. The image was not built.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Nothing would have caught a Rejected count left unwired**
- **Found during:** Task 1
- **Issue:** The planned cases test the counter and the handler, not the wiring in `__main__`, where a mistake leaves the count at 0 with no error.
- **Fix:** One integration case reads the count off the running service; `conftest.py` gained a `health_port` fixture.
- **Committed in:** `2ff7674`

**2. [Rule 3 - Blocking] The Reject port carries no FailureReason**
- **Found during:** Task 1
- **Issue:** The port receives a `DeadLetter`; `count_rejected` takes a `FailureReason`.
- **Fix:** A `DeadLetter.reason` property.
- **Committed in:** `2ff7674`

**3. [Rule 3 - Blocking] No existing test reaches the handler**
- **Found during:** Task 1
- **Issue:** The plan says to follow how the health tests reach the handler without a socket. They test `health_response` only, and `serve_health` binds a socket.
- **Fix:** `health_handler` builds the handler class; the test drives it over an in-memory connection.
- **Committed in:** `2ff7674`

**4. [Rule 2 - Missing critical] Docs and a comment described the old state**
- **Fix:** The ingest README, the Constitution's metrics line and the cadvisor comment in `prometheus.yml`, which said the ingest has no endpoint.
- **Committed in:** `2ff7674`, `5c05904`

---

**Total deviations:** 4 (2 missing critical, 2 blocking)
**Impact on plan:** `dead_letter.py`, `conftest.py`, `test_service_integration.py`, the README and the Constitution were changed beyond the plan's file list.

## Issues Encountered

- The integration suite ran with 1,794 MB available and passed.
- The ingest's tests run on Python 3.14.7 while its image is 3.13. It predates this plan and is in `deferred-items.md`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Not deployed.** The Service, the scrape job and the new ingest reach the cluster at the next `cluster.fish up`.
- Plan 17 takes the live reading of both counters.
- `/rushmore review`, `/review-tests` and `/review-comments` are left to the phase verification step.

## Self-Check: PASSED

The four created files exist and commits `2ff7674` and `5c05904` are in HEAD.

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-07*

## Phase-close review warnings (added by plan 04-18, 2026-12-10)

From `/rushmore review`. The preset gives EP rules no severity, so WARNING on an EP finding is the reviewer's ranking.

- EP-01 `services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/tests/test_health_server.py:16`: a hand-written `Connection` stands in for the socket (the real path runs in `test_service_integration.py`).
