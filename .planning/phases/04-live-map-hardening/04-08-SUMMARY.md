---
phase: 04-live-map-hardening
plan: 08
subsystem: ingest
tags: [kafka, avro, schema-registry, strimzi, python]

requires:
  - phase: 04-live-map-hardening (plan 06)
    provides: "the ingest's producer with its queue-full retry and delivery callbacks"
provides:
  - "domain ADR 0005: the event log takes vp, arr, ars and dep"
  - "hfp.stop-event.v1 declared and recorded, and hfp.stop-event.v1-value registered by register-all"
  - "EventLogProducer.send_stop_event and the stop_event_topic setting"
affects: [04-09, 04-10, 04-20]

actuals:
  tokens: 12213
  tasks: 2
  commits: 2
plan_head_before: 4652210816bbd55c8a1ecfa2475be7aaeb917425
plan_head_after: 3e781de5118a1c735d9d1e168be9a97941e0e2f5

tech-stack:
  added: []
  patterns:
    - "An Avro topic travels with the serializer of its subject (AvroTopic)"

key-files:
  created:
    - docs/adr/domain/0005-the-event-log-takes-ars.md
  modified:
    - schemas/StopEvent.avsc
    - deploy/base/kafka/topics.yaml
    - contracts/event-log.json
    - scripts/cluster/deploy/manage_schema_registry.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/event_log.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/conftest.py

key-decisions:
  - "The producer's stop_events argument is optional so no existing call changes; send_stop_event raises when it was not given, and from_settings always gives it"
  - "The stop-event serializer takes its schema from the registered subject, so the image needs no StopEvent.avsc"
  - "Open, for the user: ubus and robot messages are Rejected as invalid_topic; keep that or widen Mode (ADR domain 0005)"

patterns-established: []

requirements-completed: [ING-02]

coverage:
  - id: D1
    description: "ADR 0005 records ars and the 18 event types, and ADR 0002 says it is superseded in part"
    requirement: "ING-02"
    verification: []
    human_judgment: true
    rationale: "A decision record with a question only the user can answer"
  - id: D2
    description: "hfp.stop-event.v1 is declared and recorded with the same numbers, its subject registers, and StopEvent.avsc documents ARS"
    requirement: "ING-02"
    verification:
      - kind: other
        ref: "gate.fish --fast#event-log-registry"
        status: pass
      - kind: other
        ref: "scripts/checks/check_schema_regen.fish"
        status: pass
      - kind: integration
        ref: "scripts/checks/check_schema_compat.fish"
        status: pass
    human_judgment: true
    rationale: "Nothing was deployed, so the topic has not been created in the cluster"
  - id: D3
    description: "send_stop_event produces to the stop topic with its own serializer and retries on a full queue"
    requirement: "ING-02"
    verification:
      - kind: unit
        ref: "adapters/outbound/tests/test_event_log.py#test_a_stop_event_is_produced_to_its_own_topic_by_its_own_serializer"
        status: pass
      - kind: unit
        ref: "adapters/outbound/tests/test_event_log.py#test_a_stop_event_meeting_a_full_queue_is_polled_and_retried"
        status: pass
      - kind: manual_procedural
        ref: "one throwaway send through from_settings to a real Kafka and registry, read back and then deleted"
        status: pass
    human_judgment: false
  - id: D4
    description: "The ingest starts and delivers against a registry and broker that hold the new subject and topic"
    verification:
      - kind: integration
        ref: "uv --directory services/hfp-feed-ingest run pytest -m integration"
        status: pass
    human_judgment: false

duration: 13min
completed: 2026-12-07
status: complete
---

# Phase 4 Plan 08: Stop-event contract and producer Summary

**`hfp.stop-event.v1` is now a declared, recorded and registered contract, `ars` is decided in domain ADR 0005, and the ingest can write to the topic; nothing calls the send yet and nothing is deployed.**

## Open items for the user

**`ubus` and `robot` modes.** `Mode` has five values, so a message of either mode is Rejected as `invalid_topic` and goes to `hfp.dlq.v1`. Nobody has accepted this. None appeared in the recorded 5.65 million Position reports or in the 45 s and 20 s live samples (phase research, not rechecked here).

1. Keep rejecting them: nothing changes, and those Vehicles never appear on the map.
2. Widen `Mode`: the `mode` descriptions in the Avro schemas change and the console needs a colour for each new mode.

## Performance

- **Duration:** about 13 min
- **Started:** 2026-12-07T21:32:43Z
- **Completed:** 2026-12-07T21:45:00Z
- **Tasks:** 2
- **Files modified:** 16

## Accomplishments

- ADR 0005 written; ADR 0002 marked superseded in part.
- Topic `hfp.stop-event.v1` (1 partition, 2 days, 1.5 GB cap), its record, and its subject in `REGISTERED_PHASES`.
- `EventLogProducer.send_stop_event`; the integration fixture creates the topic.

## Task Commits

1. **Task 1: ADR, topic, record, subject, ARS documentation** - `8af6200` (feat)
2. **Task 2: the producer's stop-event send** - `3e781de` (feat)

## Test direction checked

- The three behaviour cases (two sends, one setting) failed against stub bodies, then passed.
- The added phase 4 subject case failed with `CHECKED_PHASES` set back to `{1, 3}`, then passed.

## Verification

- `scripts/checks/tests`: 268 passed. `check_schema_regen.fish`: no diff. `check_schema_compat.fish`: all four subjects compatible.
- Ingest: 288 unit and 12 integration cases passed, `mypy` clean, `lint-imports` 6 kept. The integration fixture printed `hfp.stop-event.v1-value 3`.
- `console-server:test`: 107 cases, 0 failed, 0 skipped.
- `gate.fish --fast`: 34 steps passed before each commit.
- The eight `grep` and `ls` acceptance criteria each met their count.
- The HFP page's 18 types and event descriptions were read again today through a search service's copy; a direct fetch is blocked by the site.
- No browser spec was run: none reads the stop-event topic.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Documents and comments described the old state**
- **Fix:** The ingest README (second subject, `STOP_EVENT_TOPIC`), the registry script's and compat check's "phase 1 or 3" text, and the `scheduled_time` description in `StopEvent.avsc`, which did not say which field `ARS` uses.
- **Committed in:** `8af6200`, `3e781de`

**2. [Rule 3 - Blocking] mypy rejected an existing test helper**
- **Issue:** The new keyword argument made `**dict` unpacking in `capture_deliveries` ambiguous.
- **Fix:** A `TypedDict` for the two hooks. No test case changed.
- **Committed in:** `3e781de`

### Departures from the instructions

- The integration suite ran with about 2.1 GB available, under the plan's 3,000 MB. The paused cluster's processes stay resident, so waiting would not have freed memory.
- `console-server:test` ran after both commits, not before Task 1's commit, which changed its generated `StopEvent.java`.
- Task 2 has one commit and no separate failing-test commit, as the earlier plans of this phase.

---

**Total deviations:** 2 auto-fixed (1 missing critical, 1 blocking), 3 departures
**Impact on plan:** `README.md`, `test_settings.py` and `check_schema_compat.fish` were changed beyond the plan's file list.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Not deployed.** The topic and subject reach the cluster at the next `cluster.fish up`.
- Plan 20 wires `send_stop_event` and subscribes to the four types. Until then `arr` and `dep` stay as before and no stop event is written.
- Stage 6 of `scripts/cluster/lifecycle/up.fish` waits for the raw and Clean topics only, not `hfp.dlq.v1` or `hfp.stop-event.v1`. A consumer of the stop topic (plan 09) may need that wait.
- `docs/stack/CONVENTIONS.md`, the glossary and ING-02's text still name the old event set; plan 10 owns them.
- `/rushmore review`, `/review-tests` and `/review-comments` are left to the phase verification step.

## Self-Check: PASSED

ADR 0005 exists, and commits `8af6200` and `3e781de` are in HEAD.

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-07*

## Phase-close review warnings (added by plan 04-18, 2026-12-10)

From `/rushmore review`. The preset gives EP rules no severity, so WARNING on an EP finding is the reviewer's ranking.

- EP-01 `services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/tests/test_event_log.py:315,339`: new cases run on the hand-written `StubProducer`, outside the EP-01 override's scope.
