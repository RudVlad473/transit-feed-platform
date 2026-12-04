---
phase: 02-feed-emulator-and-test-restructure
plan: 06
subsystem: feed emulator
tags: [scenario, pydantic, json-schema, mqtt, paho, test-mode]
status: complete
completed: 2026-12-03
requires:
  - phase: 02-05
    provides: "run_stack_tests.fish, with_test_broker.fish, enter and leave test mode"
  - phase: 02-04
    provides: "the ingest bounds on what a published payload may hold"
provides:
  - "scripts/feed/feed_scenario.py: Scenario, parse_scenario, render_scenario, scenario_schema"
  - "contracts/scenario.schema.json"
  - "scripts/feed/publish_scenario.py (--broker, --dry-run, --schema)"
  - "scripts/feed/scenarios/burst-with-duplicates.json"
  - "gate step pytest-feed (--full)"
affects: [02-07, 02-08, 02-15]
tech-stack:
  added: ["pydantic 2.14.4 in the root dev group (already locked for the ingest)"]
  patterns:
    - "A discriminated union on kind; the committed JSON Schema is generated from the model and a test compares them"
key-files:
  created:
    - scripts/feed/feed_scenario.py
    - scripts/feed/publish_scenario.py
    - scripts/feed/scenarios/burst-with-duplicates.json
    - scripts/feed/tests/test_feed_scenario.py
    - contracts/scenario.schema.json
  modified:
    - pyproject.toml
    - uv.lock
    - scripts/checks/gate.fish
key-decisions:
  - "Scenario fields use the glossary names (raw_delay_seconds, raw_direction, operating_contractor_id, designation); dl, dir, oper and desi appear only in the published payload"
  - "The pause before a message is wait_seconds, because Delay in CONTEXT.md means seconds behind schedule"
  - "Event time is event_seconds_before_start, 0 or more, so a future time cannot be written"
  - "Vehicle is embedded in each message, and one identity keeping one Mode is not enforced"
requirements-completed: []
metrics:
  duration: "13 min to the last code commit"
  tasks: 2
  files: 8
actuals:
  tokens: 7072
  tasks: 2
  commits: 3
commits: 3
plan_head_before: 37d2f81d4fee730b09eced91248404d14e15240d
plan_head_after: 8938c8887bea72956394cc8ddcf66a582b1057a8
coverage:
  - id: D1
    description: "A scenario is rendered with back-dated event times, wire field names, byte-identical repeats and unchanged raw payloads"
    requirement: "EMU-01"
    verification:
      - kind: unit
        ref: "scripts/feed/tests/test_feed_scenario.py (the four render cases)"
        status: pass
    human_judgment: false
  - id: D2
    description: "An invalid scenario is refused before anything is published"
    requirement: "EMU-01"
    verification:
      - kind: unit
        ref: "scripts/feed/tests/test_feed_scenario.py#test_parse_refuses_an_invalid_scenario (7 cases)"
        status: pass
      - kind: manual_procedural
        ref: "publish_scenario.py on a repeat naming no report: exit 1, 'nothing published'"
        status: pass
    human_judgment: false
  - id: D3
    description: "contracts/scenario.schema.json equals the schema of the publisher's model"
    requirement: "EMU-01"
    verification:
      - kind: unit
        ref: "scripts/feed/tests/test_feed_scenario.py#test_the_committed_schema_equals_the_schema_of_the_model"
        status: pass
    human_judgment: false
  - id: D4
    description: "Publishing the example in test mode puts six records of 9000/00101 and four of 9000/00102 on the event log"
    requirement: "EMU-01"
    verification:
      - kind: e2e
        ref: "02-06-PLAN.md Task 2 verify 2 (a=6 b=4, counts-ok)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Manual play: two vehicles with short trails near central Helsinki, no live traffic, live vehicles back after leaving"
    requirement: "EMU-01"
    verification: []
    human_judgment: true
    rationale: "The plan's human-check is visual and is the user's, collected at end of phase. Pending; not run."
---

# Phase 2 Plan 06: the feed emulator

A JSON scenario of Position reports, repeats and raw payloads is now validated, rendered as HSL's
topic and payload, and published to the test broker; the example put 6 and 4 records of its two
vehicles on the event log.

## Performance

- **Duration:** 13 min to the last code commit
- **Started:** 2026-12-03T18:54:11Z
- **Last code commit:** by 2026-12-03T19:07:58Z
- **Tasks:** 2
- **Files:** 8

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | `e4dc31d` | test: the cases, failing against a stub module |
| 1 | `59b4af1` | feat: model, parser, renderer, generated schema |
| 2 | `8938c88` | feat: the publisher, the example, gate step `pytest-feed` |

## The data model (data-modeling output)

### Entities

| Entity | Definition | Question that needs it |
|---|---|---|
| Scenario | one document: what one publishing run sends | what is published, and in what order |
| Position report | a Vehicle's report: Event time, position, optional fields | what the Vehicle says |
| Repeat | an earlier Position report sent again | which bytes are sent a second time, and where in the order |
| Raw message | any text under a Vehicle's valid topic | how a malformed message is written |

`tables: 7 -> 4`. Candidates were these four, Message, Vehicle and Mode. Message is folded into the
union of its three kinds (the order is the list; `wait_seconds` is on each). Vehicle is embedded: it
has no attributes beyond identity and Mode and is never queried alone. Mode is an enum.

### Relationships

- Each Scenario holds zero or more messages in a fixed order. Each message belongs to one Scenario.
- Each Position report and each Raw message is published under exactly one Vehicle. A Vehicle may
  have many messages.
- Each Repeat repeats exactly one Position report that comes earlier in the list. A Position report
  may be repeated zero or more times.

### Patterns

- Applied: exclusive and exhaustive subtypes (`kind`); time stored relative to the publish start.
- Rejected: one message type with `kind` and half-empty fields (polymorphic red flag); messages
  nested under their vehicle (loses the order across vehicles); a repeat count on the report (cannot
  place a copy after a later report); a Vehicle list with references (a second kind of reference to
  validate, for one invariant nothing tests).

No `erDiagram`: four entities.

### Representation

An ordered sequence. The operations are: validate the whole document, publish in list order, find a
repeated report. A repeat names its report by `id`, not by position, so a generator can insert and
remove messages without renumbering. The `id` is not published.

### Format

| Kind | Fields |
|---|---|
| `position_report` | `id`, `vehicle`, `event_seconds_before_start`, `latitude`, `longitude` (both required, nullable); optional `wait_seconds`, `raw_delay_seconds`, `raw_direction` (`"1"`, `"2"`), `operating_contractor_id`, `designation` |
| `repeat` | `repeats` (an `id`); optional `wait_seconds` |
| `raw` | `vehicle`, `payload`; optional `wait_seconds` |

`vehicle` is `operator_id` (4 digits), `vehicle_number` (5 digits), `mode`. The document is
`{"messages": [...]}`.

### Invariants

Held by the model: strict types, no unknown field, finite numbers; the identity patterns; Mode in
bus, tram, train, metro, ferry; `event_seconds_before_start` in 0..86400; `wait_seconds` in 0..3600;
report ids unique; a repeat names an earlier report. The last two are not in the JSON Schema.

Not held: one identity keeping one Mode; the ingest's 8192-byte payload cap and int32 bounds (the
ingest refuses those itself); a latitude or longitude range; the order of one Vehicle's Event times;
an empty `messages` list is accepted and publishes nothing.

### Open questions

None needs the user's choice. Add when asked for: `hdg`, `spd`, `oday`, `start` and `stop` (refused
today as unknown fields), event types other than `vp`, and a choice of the topic levels the platform
does not test (constants: `1069/1/Emulator/00:00/0`).

## TDD Gate Compliance

- RED `e4dc31d` precedes GREEN `59b4af1`; no refactor commit.
- `check tdd-red-evidence` on the JUnit report: `RED_EVIDENCE_OK`, 12 of 12 failed. Semantic
  assessment: the target, `test_render_stamps_a_report_before_the_publish_start`, failed on its
  assertion (the stub rendered `[]` against the literal message). Of the others, the seven refusals
  did not raise, two render cases failed unpacking the empty list and the schema case found no file;
  their flips below are what shows they can fail for their own reason.

## Shown failing

One test file, `scripts/feed/tests/test_feed_scenario.py`. Each line of `feed_scenario.py` below was
flipped on its own **on a disposable copy** of the module, test and schema (not in the working tree);
the unchanged copy passed 12.

| Flipped | Red |
|---|---|
| sign of the time offset (the plan's flip) | stamps-a-report, optional-fields |
| `extra="forbid"` to `"allow"` (the plan's flip) | unknown-field, schema |
| a repeat's payload gets one more byte | repeats-byte-for-byte |
| a repeat takes wait 0 instead of its own | repeats-byte-for-byte |
| `dl` takes the contractor id | optional-fields |
| raw payload stripped | raw-payload-unchanged |
| operator pattern `{4}` to `{2,4}` | operator-id-90, schema |
| vehicle pattern `{5}` to `{3,5}` | vehicle-number-101, schema |
| `mode: Mode` to `str` | mode-plane, schema |
| event time `ge=0` to `ge=-1` | time-after-the-publish-start, schema |
| the repeat check off | repeat-naming-no-report |
| the used-twice check off | report-id-used-twice |
| a field description changed | schema |

No test covers `publish_scenario.py`: it drives a real broker and was run against one.

## Evidence

- Task 1 verify: `scenario-ok` (12 passed, pins, lock, ruff).
- Dry run of the example: `ten-messages`. `--schema` output equals the committed file.
- Task 2 verify 2, real cluster: `published 10 messages`, `a=6 b=4`, `counts-ok`; health waits 64 s
  before and 12 s after the restore.
- Publisher exits, run by hand: invalid scenario 1, missing file 1, no broker 1, no argument 2,
  `--broker nonsense` 2.
- `mise exec -- fish scripts/checks/gate.fish --fast`: passed, 24 steps.
- `uv run pytest` at the root (checks and feed): 250 passed.

## Pending human check

Not run; the user's, at end of phase:

1. `fish scripts/cluster/enter_test_mode.fish`
2. `fish scripts/cluster/with_test_broker.fish -- uv run --script scripts/feed/publish_scenario.py scripts/feed/scenarios/burst-with-duplicates.json`
3. Open http://127.0.0.1:18473 before publishing a second time.
4. `fish scripts/cluster/leave_test_mode.fish`

Expected: two vehicles with short trails near central Helsinki and no live traffic; after leaving,
the live HSL vehicles are back.

## Not verified

- `gate.fish --full` and `--scan`, so `pytest-feed` has not run as a gate step; its command passed.
- The publisher's CONNACK timeout, a refused CONNACK, an unacknowledged publish, and a `raw` message
  or `--broker` with another address against a broker.
- The published payloads were not read back from the event log; the check counts keys.
- `/rushmore review`, `/review-tests` and `/review-comments` were not run by this executor.

## Decisions Made

- The four decisions of the frontmatter.
- `requirements-completed` stays empty: `requirements.ready-ids` reports EMU-01 blocked by sibling
  plans, as in plans 02-02, 02-05 and 02-16.

## Deviations from Plan

**1. [CLAUDE.md, X-01] Field names.** The plan said "optional dl, oper, dir, desi".
`ENGINEERING_PREFERENCES.md` X-01 and the Constitution's glossary pairs keep wire names as aliases
only, so the scenario uses the glossary names. The pause is `wait_seconds`, not "delay", for the same
rule; the dry run prints that key.

**2. [Rule 2 - Missing critical] Bounds and one more refusal.** Upper bounds on the two times (an
unbounded value would overflow a datetime or a sleep after validation passed), finite numbers only,
and a report id used twice is refused (a repeat would be ambiguous). The two upper bounds have no
test of their own.

**3. `kind` and `raw_direction` are enums** (X-04), and `vehicle_number` has a refusal case beside
`operator_id`.

## Observed

- The cluster is paused, on the live feed (`broker_selected` names `mqtt.hsl.fi`, no mosquitto
  deployment), with no hold.
- `strimzi-cluster-operator`: 17 restarts (16 at the end of 02-05), and `0/1 CrashLoopBackOff` at the
  one reading, 12 s after an unpause. Not investigated; already in `deferred-items.md`.
  `hsl-entity-operator` 6, unchanged.

## Left for later

- Constitution Section 2 says the root `uv run pytest` runs the repository checks; it now runs
  `scripts/feed/tests` too, and Section 5 does not list `pytest-feed`. Plan 02-15 records them.

## Known Stubs

None.

## Self-Check: PASSED

The five created files and this SUMMARY exist; `e4dc31d`, `59b4af1` and `8938c88` are ancestors of
HEAD; `scripts/feed/tests` was run again at the end (12 passed).

## Rushmore review warnings (open)

From `/rushmore review` over the phase diff (2026-12-04); not fixed. Line numbers are as reviewed.

- EP-10: the test broker port 18883 is defined twice, in `scripts/feed/publish_scenario.py:33` (02-06) and `scripts/cluster/with_test_broker.fish:25` (02-05).
- EP-13: related time limits are loose constants in `scripts/feed/publish_scenario.py:34-35` and `scripts/feed/feed_scenario.py:18-19`.
