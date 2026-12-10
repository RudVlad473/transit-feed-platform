---
phase: 04-live-map-hardening
plan: 17
subsystem: testing
tags: [boundary-tests, playwright, ajv, avro, kafka, schema-registry, cdp, sse, gate]

requires:
  - phase: 04-live-map-hardening (plan 02)
    provides: "the approved and pinned ajv 8.20.0 and ajv-formats 3.0.1"
  - phase: 04-live-map-hardening (plans 13, 16)
    provides: "createStopReport and the accessibility spec"
  - phase: 04.1-remote-nonprod-and-test-loop
    provides: "the nonprod cluster and cluster.fish deploy / run"
provides:
  - "tests/browser/boundary.spec.ts: the two boundary tests of ADR-tech-0017 against the nonprod cluster"
  - "tests/browser/frame-contracts.ts: ajv 2020-12 validators over contracts/*.schema.json"
  - "readDecodedValues and readRecordsWithHeaders in tests/browser/event-log.ts"
  - "gate.fish --browser naming seven tests, failing when one is absent, skipped or failed"
affects: [04-18, 04-21]

actuals:
  tokens: 5150
  tasks: 2
  commits: 2
plan_head_before: 45ccff0e36b6a54bf58f437400620cae1398e821
plan_head_after: 4e27f0a6fe1064fb743b54bda14e288487932695

tech-stack:
  added: []
  patterns:
    - "A boundary test reads the real other side: records decoded by the registry's own Avro console consumer, frames read from the page's network layer over CDP"
    - "A gate that names tests passes Playwright a --grep of the escaped titles and then checks the JSON report, because Playwright exits 0 over a skipped test"

key-files:
  created:
    - tests/browser/boundary.spec.ts
    - tests/browser/frame-contracts.ts
  modified:
    - tests/browser/event-log.ts
    - tests/browser/publish-scenario.ts
    - scripts/checks/gate.fish

key-decisions:
  - "The event-schema test decodes with kafka-avro-console-consumer in the schema-registry pod, so the schemas are the registry's and no Avro package is added to the tests"
  - "frame-contracts.ts holds the checking loop and returns a list of failures: the Playwright lint forbids a conditional inside a test body"

patterns-established: []

# Not marked in REQUIREMENTS.md: requirements.ready-ids returned every ID as blocked, because plans 04-18 and 04-21 (and 04-13, 04-19, 04-20 for some) declare them and have no SUMMARY yet.
requirements-completed: []

coverage:
  - id: D1
    description: "The raw, Clean, stop-event and dead-letter records of a scenario decode with their registered schemas and hold the literal values the scenario put in them"
    requirement: VER-09
    verification:
      - kind: e2e
        ref: "tests/browser/boundary.spec.ts, boundary: event schemas, against nonprod: 3 passes (alone, in gate --browser, in the skip demonstration); fails with a deliberately wrong reason header"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every SSE frame the page receives and every server-time answer validates against its contract in contracts/, and an unknown event name fails"
    requirement: VER-09
    verification:
      - kind: e2e
        ref: "tests/browser/boundary.spec.ts, boundary: browser and console-server, against nonprod: 3 passes; fails with the halt frames checked against the position contract"
        status: pass
    human_judgment: false
  - id: D3
    description: "gate.fish --browser runs seven named tests and fails when one is absent, skipped or failed"
    requirement: VER-10
    verification:
      - kind: other
        ref: "fish scripts/checks/gate.fish --browser: 7 passed, PASS browser-report; the hand run with one title excluded: check_browser_report.fish exit 1, 'absent: axe finds no violation with the Staleness banner up'"
        status: pass
      - kind: unit
        ref: "uv run pytest scripts/checks/tests/test_check_browser_report.py: 9 passed"
        status: pass
    human_judgment: false
  - id: D4
    description: "rejected_total{reason=\"json_decode_error\"} read through Prometheus counts the malformed messages the test published"
    requirement: ING-02
    verification:
      - kind: other
        ref: "Prometheus query through the API server's service proxy: 6 before the first run, 8 at 2026-12-09T16:20:41Z after two runs that publish one non-JSON message each"
        status: pass
    human_judgment: false
  - id: D5
    description: "VER-10's manual keyboard pass by a person"
    requirement: VER-10
    verification:
      - kind: manual_procedural
        ref: "not done by a person; this plan only runs the four accessibility tests, and plan 04-16's D5 is still open"
        status: unknown
    human_judgment: true
    rationale: "keys sent by a driver are not a person at a keyboard"

duration: 45min
completed: 2026-12-09
status: complete
---

# Phase 4 Plan 17: The two boundary tests and the named browser gate Summary

**Two boundary tests against the nonprod cluster (event schemas decoded by the registry's own Avro consumer, and every SSE frame validated with ajv 2020-12 from the page's network layer), and `gate.fish --browser` now runs seven named tests and refuses a run in which one is missing.**

## Performance

- **Duration:** about 45 min, most of it waiting on cluster runs; the event-schema test takes 2.6 min because each `kubectl exec` JVM takes 15 to 45 s
- **Completed:** 2026-12-09
- **Tasks:** 2
- **Task commits:** 2

## Task Commits

1. **Task 1: the event-schema boundary test** - `f693cb2` (test)
2. **Task 2: the browser boundary test and the gate's seven names** - `4e27f0a` (test)

## What was measured

**Prometheus, `rejected_total{reason="json_decode_error"}`** (the reading plan 06 deferred), through
`kubectl --context hsl-nonprod get --raw .../services/prometheus:http/proxy/api/v1/query`:

| When | Value |
| --- | --- |
| before my first run of the event-schema test | 6 |
| 2026-12-09T16:20:41Z, after two runs (one passing, one with a deliberately broken last assertion) | 8 |

The counter was already 6 from earlier plans, so "at least 1" alone would not have shown this plan's messages: the difference of 2 equals the two runs.

**`gate.fish --browser`** (deploys, then one Playwright call, then the report check):

```
✓ accessibility.spec.ts › every tab stop shows a visible focus outline (4.8s)
✓ accessibility.spec.ts › without WebGL 2 the page says the map is unavailable (2.0s)
✓ accessibility.spec.ts › axe finds no violation with the Staleness banner up (4.7s)
✓ accessibility.spec.ts › axe finds no violation with the Staleness banner down (46.9s)
✓ boundary.spec.ts › boundary: event schemas ... (2.6m)
✓ boundary.spec.ts › boundary: browser and console-server ... (10.5s)
✓ cluster-smoke.spec.ts › console on nonprod › attribution is visible in full (4.4s)
7 passed (3.8m)   PASS browser-specs   PASS browser-report   gate: browser passed
```

**The skip demonstration:** the same Playwright command by hand with `--grep-invert` on
"axe finds no violation with the Staleness banner up": Playwright ran 6 tests and exited 0. `check_browser_report.fish`
over that report with all seven titles printed `absent: axe finds no violation with the Staleness banner up` and exited 1.

**Falsification, each test run in both directions:**

- Event schemas: passes on the real code; with the last assertion changed to `"json_decode_errorX"` it failed with `Received: "json_decode_error"`. This shows the run reaches the dead-letter header read. It does not show that each earlier assertion (the sign rule, the 20 000 ms, the integer checks) would fail if its value were wrong: only the last one was mutated.
- Browser and console-server: passes on the real contracts; with `vehicle-halt` checked against the position schema it failed on the halt frame, naming `missing ingest_time` and attaching the frame's text.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug in the plan] The Clean record has no `time_ms`**
- **Found during:** Task 1
- **Issue:** the plan asks for the Clean record's `time_ms` as an integer; `schemas/CleanVehiclePosition.avsc` has `event_time` and `ingest_time` (timestamp-millis, long) and `rule_version`. `time_ms` is a field of the backlog event's points.
- **Fix:** asserted `rule_version` is an integer of at least 1, and `event_time` and `ingest_time` as integers, on the Clean, raw and stop-event records.
- **Files modified:** tests/browser/boundary.spec.ts
- **Commit:** f693cb2

**2. [Rule 3 - Blocking] `raw_delay_seconds` was not in the TypeScript scenario type**
- **Found during:** Task 1
- **Issue:** the sign-rule assertion needs a published `dl`; `publish-scenario.ts` (not in the plan's file list) typed `position_report` without the field that `contracts/scenario.schema.json` already has.
- **Fix:** added the optional field to the type.
- **Files modified:** tests/browser/publish-scenario.ts
- **Commit:** f693cb2

**3. [Rule 3 - Blocking] `ajv/dist/2020` does not resolve under Node's ESM loader**
- **Found during:** Task 2, first run (`Cannot find module ... Did you mean "ajv/dist/2020.js"?`)
- **Fix:** import `ajv/dist/2020.js`; the plan's grep for `ajv/dist/2020` still matches.
- **Files modified:** tests/browser/frame-contracts.ts
- **Commit:** 4e27f0a

**4. [Rule 1 - Bug] The Avro console consumer logs to stdout**
- **Found during:** Task 1, by running it by hand
- **Issue:** its configuration dump (about 240 lines) goes to stdout beside the records, so a line count over stdout is wrong.
- **Fix:** `readDecodedValues` counts and parses only lines that start with `{`. It also uses `--formatter-property` for the registry URL, because the consumer reports `--property` as deprecated.
- **Files modified:** tests/browser/event-log.ts
- **Commit:** f693cb2

**Plan elaborations, not defects:** `readDecodedValues` returns `{ text, value }` per record and not only the parsed value, because a float and an integer parse to the same JavaScript number and only the printed text tells them apart; the integer check reads the text. The three Avro reads have a 180 s hang limit (the others keep 60 s) because the JVM took 15 to 45 s.

**Total deviations:** 4 auto-fixed (2 Rule 1, 2 Rule 3). **Impact:** none on the plan's goal.

## Findings left open

1. **The schema-registry container was killed once while I probed it (unproven cause).** `kubectl get pod` shows `schema-registry` with 1 restart, last state `terminated, exitCode 137, reason "Error"`, finished 2026-12-09T16:10:44Z, within about a minute of my second hand probe starting `kafka-avro-console-consumer` in that container. The registry's working set had peaked near 394 MB of its 512 MiB limit, and the plan told me to run the consumer there. Kubernetes did not say `OOMKilled`, so I cannot say the extra JVM caused it. Three spec runs and the gate run since (each with three consumer reads at `-Xmx64m`) caused no further restart. **Consequence if it is the memory:** a boundary run can restart the registry mid-run and fail with a connection error (I did not check how the ingest and processor behave during a registry restart). **Options for you:** raise the registry's memory limit in `deploy/base/schema-registry/deployment.yaml` (outside this plan's files, and it changes what nonprod runs), lower the consumer's heap, or read the registry by a separate short-lived pod. I changed none of them.
2. **VER-10's manual keyboard pass by a person is not done** (plan 04-16's D5). This plan runs the four accessibility tests in the gate; it does not replace the pass.
3. **The "banner down" axe test passed twice here (46.9 s and 46.7 s).** Plan 04-16 recorded it as not passing on its final build because publishes stalled. These two passes are on a different day's cluster state; I do not claim the cause of that stall is understood.
4. **WR-02 of 04.1-REVIEW.md did not bite:** the two `deploy` runs completed (53 s for the logged one). I did not check whether `check_console_assets.fish` ran, and I did not touch either script.
5. **Not run in this plan:** `/review-tests --depth full`, `/rushmore review` and `/review-comments` are phase-verification steps (CLAUDE.md), and `rushmore update` is due before the phase ships because `gate.fish --browser` changed its list. The plan's retries and the deliberate-failure mutations were done by hand and reverted (`rg MUTATION|errorX tests/browser` finds nothing).

## Known Stubs

None.

## Threat Flags

None beyond the plan's register. T-04-29 holds: the consumers are read-only, take a fixed offset range and a timeout, and run through `execFile` with argument arrays. A console consumer in the registry pod registers an automatic consumer group (`console-consumer-NNNNN`) on the broker, which is not a write to any topic.

## Self-Check: PASSED

- `tests/browser/boundary.spec.ts`, `tests/browser/frame-contracts.ts`: FOUND
- `f693cb2`, `4e27f0a`: reachable from HEAD
- Acceptance criteria: `readDecodedValues` 1, `boundary: event schemas` 1, `ajv/dist/2020` 1, `boundary: browser and console-server` in gate.fish 1, `attribution is visible in full` in gate.fish 1: all at least 1
- `pnpm --dir tests/browser run lint`: passes
- `uv run pytest scripts/checks/tests/test_check_browser_report.py`: 9 passed

## Phase-close review warnings (added by plan 04-18, 2026-12-10)

From `/rushmore review`. The preset gives EP rules no severity, so WARNING on an EP finding is the reviewer's ranking.

- EP-15 `tests/browser/specs/scenario-map/boundary-frames.spec.ts:29`: `test.setTimeout(240_000)` states no measured duration; the case took 11.0 s on 2026-12-10.
- EP-10 `tests/browser/specs/scenario-map/boundary-frames.spec.ts:22`: `STOP_ID` is also defined in `feed-stop.spec.ts:21`.
