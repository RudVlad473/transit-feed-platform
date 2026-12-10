---
phase: 04-live-map-hardening
plan: 20
subsystem: ingest
tags: [mqtt, kafka, avro, pydantic, python]

requires:
  - phase: 04-live-map-hardening (plan 08)
    provides: "hfp.stop-event.v1, its registered subject and EventLogProducer.send_stop_event"
provides:
  - "arr, ars and dep reports written to hfp.stop-event.v1 as StopEvent records"
  - "SendStopEvent port, StopPayload, AcceptedStop, normalize_stop, record_stop"
  - "subscription to the four filters derived from EventType; MQTT_TOPIC_FILTER removed"
affects: [04-10, 04-19]

actuals:
  tokens: 13713
  tasks: 2
  commits: 2
plan_head_before: c3c9295918b68bf36ab539f66f9919febe9b1654
plan_head_after: fe1406eb8cb930bfc8f2fcf70fe5b1b17c044a87

tech-stack:
  added: []
  patterns:
    - "The payload wrapper is chosen by the topic's event type, and the payload's type decides the outcome"

key-files:
  created: []
  modified:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/feed_payload.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/accept.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/normalize.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/record.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/ingest_message.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/mqtt_feed.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/test_service_integration.py
    - deploy/base/hfp-feed-ingest/kustomization.yaml

key-decisions:
  - "A stop report's stop is required and taken as text or integer, as domain ADR 0003 says, not integer only as the plan wrote"
  - "Open, for the user: Position reports of trains more than 7,200 s late are Rejected and filled hfp.dlq.v1 at about 5 records a second after the deploy; they parse, and only the bound refuses them"

patterns-established: []

requirements-completed: [ING-02]

coverage:
  - id: D1
    description: "An arr, ars or dep report is read under its own wrapper, normalized into a StopEvent and handed to SendStopEvent; one with no stop is Rejected"
    requirement: "ING-02"
    verification:
      - kind: unit
        ref: "application/tests/test_accept.py, test_normalize.py, test_record.py, test_ingest_message.py, parsing/tests/test_feed_payload.py"
        status: pass
    human_judgment: false
  - id: D2
    description: "The ingest subscribes to vp, arr, ars and dep only, on every connect"
    requirement: "ING-02"
    verification:
      - kind: unit
        ref: "adapters/inbound/tests/test_mqtt_feed.py#test_feed_subscribes_to_the_four_wanted_event_types_when_it_connects"
        status: pass
    human_judgment: false
  - id: D3
    description: "Of the 18 event types, one vp record and ARR, ARS, DEP in publish order are recorded and none is a dead letter; a dep with no stop is a dead letter"
    requirement: "ING-02"
    verification:
      - kind: integration
        ref: "tests/test_service_integration.py#test_of_the_18_event_types_four_are_recorded_and_none_is_a_dead_letter"
        status: pass
      - kind: integration
        ref: "tests/test_service_integration.py#test_a_rejected_message_lands_in_the_dead_letter_topic_and_the_next_report_is_recorded[dep_without_stop]"
        status: pass
    human_judgment: false
  - id: D4
    description: "The deployed ingest fills the stop-event log from the live feed"
    requirement: "ING-02"
    verification:
      - kind: manual_procedural
        ref: "cluster hsl after up: hfp.stop-event.v1 end offset 536 to 892 in 64 s, no error line in the pod log"
        status: pass
      - kind: e2e
        ref: "tests/browser/feed-malformed.spec.ts"
        status: pass
    human_judgment: false

duration: 36min
completed: 2026-12-07
status: complete
---

# Phase 4 Plan 20: Stop reports through the ingest Summary

**The ingest now subscribes to `vp`, `arr`, `ars` and `dep` only and writes the three stop types to `hfp.stop-event.v1`; it is deployed to the local cluster, where the topic fills from the live feed.**

## Open item for the user

**Late trains fill the dead-letter topic.** In the first 800 dead letters after the deploy (about 00:40 Helsinki time), the Position reports were from 5 trains with `dl` from -7,201 to -7,960, that is 2 h 0 min to 2 h 13 min late, on Journeys that started at 22:00 and 22:40. The 7,200 s bound is plan 05's rule (D-03, an assumed value in REQUIREMENTS ING-04) and this plan did not change it. Your rule is that the topic holds messages that were expected to work and are broken; whether these are broken is yours to say. None of the 886 rejections in the pod log read at that time came from `arr`, `ars` or `dep`.

1. Ignore and count them instead of rejecting: the topic keeps only broken messages, and those trains stay off the map. (recommended)
2. Raise the bound: they reach the map, with Delays that may be wrong (not checked).
3. Leave as is: the topic grows by about 5 records a second while such trains report.

## Performance

- **Duration:** about 36 min
- **Started:** 2026-12-07T22:11:53Z
- **Completed:** 2026-12-07T22:48:12Z
- **Tasks:** 2
- **Files modified:** 24

## Accomplishments

- `ARS` in `EventType`; `StopPayload`, `AcceptedStop`, `normalize_stop`, `record_stop` and the `SendStopEvent` port, wired to `send_stop_event`.
- Four filters from `EventType`; the topic-filter setting, its tests and its environment entry are gone.
- The 18-type and dep-without-stop integration cases.

## Task Commits

1. **Task 1: parse, normalize and send stop reports** - `d398143` (feat)
2. **Task 2: four-filter subscription and integration cases** - `fe1406e` (feat)

## Test direction checked

- Task 1: all 26 new cases failed against stub bodies, then passed.
- Task 2: the subscription case, the 18-type case and `dep_without_stop` failed against the `vp`-only subscription, then passed. The 18-type case failed at its wait for a stop record, so its "no dead letter" and "one `vp` record" assertions were not seen failing on their own.

## Verification

- Ingest: 314 unit and 14 integration cases passed, `mypy` clean, `lint-imports` 6 kept.
- `gate.fish --fast`: 34 steps passed before each task commit.
- The plan's six `grep` acceptance criteria met their counts.
- 90 s of live `arr`, `ars` and `dep` messages through `accept`, `normalize_stop` and the Avro serializer: 651 of 651 serialized, all with an integer `stop` and a scheduled time.
- `feed-malformed.spec.ts` against the deployed cluster in test mode: 1 passed. No other browser spec was run.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `stop` as integer only would have refused a documented shape**
- **Found during:** Task 1
- **Issue:** The plan wrote `stop: int`. Domain ADR 0003 (accepted) says the bridge takes `stop` as text or integer, and the HSL page types it as text.
- **Fix:** `stop` is required, a non-empty string or an integer. Missing, null and empty are Rejected.
- **Committed in:** `d398143`

**2. [Rule 2 - Missing critical] Documents and comments described the old state**
- **Fix:** The ingest README, the metrics module's docstring, the `Ignore` port's docstring and a comment in `measure_broker_lag.py`.
- **Committed in:** `d398143`, `fe1406e`

### Departures from the instructions

- The integration suite ran with about 2.6 GB available, under the plan's 3,000 MB. The paused cluster's processes stay resident, so waiting would not have freed memory.
- Each task has one commit and no separate failing-test commit, as the earlier plans of this phase.
- `ingest_message`'s other test file, `test_ingest_message.py`, and `hsl_example.py` are outside the plan's file list.

---

**Total deviations:** 2 auto-fixed (1 bug, 1 missing critical), 3 departures
**Impact on plan:** No behaviour beyond the plan, apart from taking a text `stop`.

## Issues Encountered

- The first `cluster.fish up` failed on a network read while the `console-server` image build was downloading; the second succeeded.
- My first browser run found no tests: a custom command under test mode must set `FEED_TEST_MODE=1` and go through `forward`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- The cluster now runs `fe1406e`, which also deploys plans 08 and 09 for the first time. It is paused.
- `hfp.stop-event.v1` now carries records, and nothing reads them until plan 19. Plan 19 still has to cap a stop event's Event time (STATE.md blocker from plan 09).
- `docs/stack/CONVENTIONS.md`, the glossary and ING-02's text still name the old event set; plan 10 owns them. ING-02 stays Pending until the other plans that declare it finish.
- `/rushmore review`, `/review-tests` and `/review-comments` are left to the phase verification step.

## Self-Check: PASSED

Commits `d398143` and `fe1406e` are in HEAD, and the eight listed key files exist.

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-07*

## Phase-close review warnings (added by plan 04-18, 2026-12-10)

From `/rushmore review`. The preset gives EP rules no severity, so WARNING on an EP finding is the reviewer's ranking.

- EP-01 `services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/tests/test_mqtt_feed.py:29`: `monkeypatch` replaces the paho client's `subscribe`.
