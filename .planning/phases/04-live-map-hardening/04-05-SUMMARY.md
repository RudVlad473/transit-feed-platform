---
phase: 04-live-map-hardening
plan: 05
subsystem: ingest
tags: [python, kafka, dead-letter, mqtt, strimzi]

requires:
  - phase: 04-live-map-hardening (plan 03)
    provides: "adapters/outbound/event_log.py and application/ports/outbound.py, where the new outbound code goes"
provides:
  - "one outcome per message: Accepted, Ignored or Rejected, with the delay bound of 7,200 s"
  - "application/dead_letter.py and EventLogProducer.send_rejected: raw bytes and four headers to hfp.dlq.v1"
  - "KafkaTopic hfp.dlq.v1, its event-log record, and phase 4 records under the registry check"
  - "Reject and Ignore ports, wired in __main__"
affects: [04-06, 04-08, 04-20]

actuals:
  tokens: 18830
  tasks: 3
  commits: 4
plan_head_before: 0c133126fb0d63449444c42e1fd772829574f13a
plan_head_after: 5c97b3d025f8920453c319d43d56923f8fc215cb

tech-stack:
  added: []
  patterns:
    - "A message outcome is a frozen dataclass per outcome, matched with assert_never"

key-files:
  created:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/dead_letter.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/domain/record_key.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_dead_letter.py
  modified:
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/accept.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/ingest_message.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/application/parsing/topic.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/event_log.py
    - services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/inbound/mqtt_feed.py
    - deploy/base/kafka/topics.yaml
    - contracts/event-log.json
    - scripts/checks/check_event_log_registry.py
    - docs/engineering-practices/CONSTITUTION.md

key-decisions:
  - "A topic that is not UTF-8 is Rejected by a flag the MQTT adapter passes, not by its escaped text, which parses when the bad byte is in a free-text level"
  - "record_key lives in domain/record_key.py: in record.py it closed an import cycle through the ports"
  - "The descoped drill topics have created_in_phase null; the registry check covers phases 1, 3 and 4"

patterns-established:
  - "A Rejected reason is a FailureReason value and goes to the DLQ unchanged as the reason header: never rename one"

requirements-completed: [ING-02, ING-04]

coverage:
  - id: D1
    description: "Each message is Accepted, Ignored or Rejected; the delay and size bounds hold at the limit and one past it"
    requirement: "ING-02"
    verification:
      - kind: unit
        ref: "services/hfp-feed-ingest/src/hfp_feed_ingest/application/tests/test_accept.py and application/parsing/tests/test_topic.py"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each of the six Rejected reasons lands in hfp.dlq.v1 with its reason header, and the next report is still recorded"
    requirement: "ING-04"
    verification:
      - kind: integration
        ref: "uv --directory services/hfp-feed-ingest run pytest -m integration (11 passed)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A topic that is not UTF-8 is Rejected and escaped into the mqtt_topic header"
    requirement: "ING-02"
    verification:
      - kind: unit
        ref: "adapters/inbound/tests/test_mqtt_feed.py and application/tests/test_ingest_message.py"
        status: pass
    human_judgment: false
  - id: D4
    description: "hfp.dlq.v1 is declared and recorded, and the registry check holds the two together"
    requirement: "ING-04"
    verification:
      - kind: unit
        ref: "uv run pytest scripts/checks/tests/test_check_event_log_registry.py (57 passed)"
        status: pass
      - kind: other
        ref: "gate.fish --fast, step event-log-registry"
        status: pass
    human_judgment: false
  - id: D5
    description: "The topic exists in the running cluster"
    verification: []
    human_judgment: true
    rationale: "Nothing was deployed in this plan, so the cluster does not have the topic yet"

duration: 15min
completed: 2026-12-07
status: complete
---

# Phase 4 Plan 05: Ingest outcomes and the dead-letter topic Summary

**Every message the ingest takes is now Accepted, Ignored or Rejected, and each Rejected one goes to `hfp.dlq.v1` as raw bytes with its reason, shown for all six reasons against a real broker and Kafka.**

## Performance

- **Duration:** about 15 min
- **Started:** 2026-12-07T20:53:20Z
- **Completed:** 2026-12-07T21:06:52Z (last task commit)
- **Tasks:** 3

## Accomplishments

- The 14 unwanted HFP event types, and `arr` and `dep` for now, are Ignored: logged, passed to the `Ignore` port, never sent to the dead-letter topic.
- A Delay beyond 7,200 s either way is Rejected as `delay_out_of_bounds`. No coordinate check was added (D-04).
- The dead-letter record is the payload cut at 8,192 bytes, keyed by Vehicle when the topic parsed, with headers `reason`, `mqtt_topic`, `ingest_time` and `payload_bytes`.
- `hfp.dlq.v1`: 1 partition, 7 days, 500 MB cap. The sizes are arithmetic, not measured on disk.

## Task Commits

1. **Task 1: one outcome per message** - `5d7af83` (feat)
2. **Task 2: Rejected to the dead-letter send** - `d32a254` (feat)
3. **Task 3: topic, record, check and integration cases** - `a7f6947` (feat)
4. **Constitution row for the outcome types** - `5c97b3d` (docs)

## Test direction checked

- Task 1: with only the new names added, 30 of the new cases failed against the old behaviour, then passed. The accepting side of each bound (7,200, -7,200, no `dl`, 8,192 bytes, no coordinates) passed both ways, as it must.
- Task 2: with empty `dead_letter` and `send_rejected` bodies, 24 cases failed, then passed. Some of those were old producer cases that failed only because the stub gained a `headers` argument. The no-key `dead_letter` case passed both ways.
- Task 3: the 5 new or changed registry cases failed before the change. The six integration cases were run only against the finished code, never seen failing.

## Verification

- Ingest unit suite: 280 passed. Integration suite: 11 passed. `mypy`: no issues. `lint-imports`: 6 kept.
- Registry check tests: 57 passed. `gate.fish --fast`: passed before each commit.
- Every `grep` acceptance criterion of the three tasks met its count.

## Decisions Made

See `key-decisions`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] An escaped topic could still be Accepted**
- **Found during:** Task 2
- **Issue:** The plan hands a non-UTF-8 topic on as escaped text and expects `parse_topic` to reject it. With the bad byte in the headsign or another free-text level the text parses, so the report would have been recorded with a literal `\xff`.
- **Fix:** `mqtt_feed` passes `topic_is_utf8` to `on_message`; `ingest_message` rejects such a message as `invalid_topic` with no key.
- **Committed in:** `d32a254`

**2. [Rule 3 - Blocking] Import cycle through the new ports**
- **Found during:** Task 2
- **Issue:** `ports/outbound` needs `DeadLetter`, which reaches `accept`, which imported `record_key` from `record`, which imports `ports/outbound`.
- **Fix:** `record_key` moved to `domain/record_key.py`; its callers follow.
- **Committed in:** `d32a254`

**3. [Rule 2 - Missing critical] Docs described the old behaviour**
- **Issue:** The ingest README had no outcomes, dead-letter topic or `DLQ_TOPIC`. The Constitution and entity router required a `StrEnum Outcome` that never existed, against the dataclasses the plan specifies.
- **Fix:** All three updated.
- **Committed in:** `d32a254`, `5c97b3d`

**4. Drill records carry no phase, not another phase**
- The plan allows an unchecked phase with the reason in `source`. `source` is a closed vocabulary in that file, so the records have `created_in_phase: null` and a `created_in_phase_note`.
- **Committed in:** `a7f6947`

---

**Total deviations:** 4 (1 bug, 1 blocking, 1 missing critical, 1 choice of form)
**Impact on plan:** The first changes the `on_message` and `ingest_message` signatures. No scope was added.

## Issues Encountered

- The integration suite ran with 1,970 MB available, under the plan's 3,000 MB line. No other test run was active to wait for; the memory was held by the paused cluster and long-lived tools. All 11 passed.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **Not deployed.** The cluster gets `hfp.dlq.v1` and the new ingest at the next `cluster.fish up`.
- Until plan 20 adds `ARS` to `EventType`, an `ars` message would be Rejected as `invalid_topic` and not Ignored. The subscription is `vp` only, so none arrives.
- `ignore_message` in `__main__` does nothing by design; plan 06 adds the counters.
- No integration case shows an Ignored type staying out of the dead-letter topic: the subscription delivers none. Plan 20's 18-type case does.
- A non-UTF-8 topic has not been run against a real broker; the test broker disconnects such a publisher.
- `REQUIREMENTS.md`, the roadmap's criterion 1 and `docs/stack/CONVENTIONS.md` still name the older event set; this plan did not edit them.
- `/rushmore review`, `/review-tests` and `/review-comments` are left to the phase verification step.

## Self-Check: PASSED

The three created files exist and commits `5d7af83`, `d32a254`, `a7f6947` and `5c97b3d` are in HEAD. `ING-02` and `ING-04` are not marked complete in `REQUIREMENTS.md`: later plans of this phase declare them too.

---
*Phase: 04-live-map-hardening*
*Completed: 2026-12-07*

## Phase-close review warnings (added by plan 04-18, 2026-12-10)

From `/rushmore review`. The preset gives EP rules no severity, so WARNING on an EP finding is the reviewer's ranking.

- EP-01 `services/hfp-feed-ingest/src/hfp_feed_ingest/adapters/outbound/tests/test_event_log.py:124,291,302`: new cases run on the hand-written `StubProducer`; the EP-01 override names only `test_ingest_properties.py`.
