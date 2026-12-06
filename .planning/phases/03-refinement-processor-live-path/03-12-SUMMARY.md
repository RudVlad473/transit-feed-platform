---
phase: 03-refinement-processor-live-path
plan: 12
subsystem: cluster-tooling, browser-tests
tags: [health-wait, sse-probe, stack-specs, clean-event-log, clean-01, clean-02, clean-03]
requires:
  - phase: 03-refinement-processor-live-path
    provides: plans 07, 09 and 10 (the processor writes the Clean topic, console-server serves it), plan 11 (the browser holds no event rule)
provides:
  - "wait_healthy needs a vehicle-position event on the console stream within one probe, so a stopped processor is refused (folded todo)"
  - "stack specs that read the raw and the Clean topic: a burst with duplicates and an impossible jump (written, not run)"
affects: [03-13, 03-14, cluster-scripts, tests-browser]
status: complete-with-unrun-verification
plan_head_before: a5c47087271fd640ebb9aa8fca6143691830c934
plan_head_after: 84c860109b6f7d2558f7fceb228f440f92956789
actuals:
  tokens: 5292
  tasks: 2
  commits: 2
tech-stack:
  added: []
  patterns:
    - "a probe that opens the stream first and publishes the warm-up while it is open (a job of its own, one second later); string match -q ends the pipe at the first event"
key-files:
  created: []
  modified:
    - scripts/cluster/lifecycle/state.fish
    - scripts/cluster/test_mode/overlay.fish
    - tests/browser/event-log.ts
    - tests/browser/publish-scenario.ts
    - tests/browser/feed-burst.spec.ts
    - tests/browser/feed-properties.spec.ts
    - .planning/todos/completed/2026-12-05-make-the-health-wait-require-a-record-on-the-console-stream.md
key-decisions:
  - "Healthy means the console answers and, within one 10 s probe, its stream carries a vehicle-position event. A vehicle-backlog frame does not count."
  - "The warm-up alternates latitude 60.1700 and 60.1701 by a per-process turn counter, set in the parent shell before the publisher job starts (a global set inside a backgrounded block is lost)."
requirements-completed: []
duration: "about 115 min wall, nearly all of it waiting on a cluster that could not hold a healthy state"
completed: 2026-12-06
coverage:
  - id: D1
    description: "A dead processor makes the health wait fail"
    requirement: CLEAN-01
    verification:
      - kind: other
        ref: "cluster.fish run -- bash -c (processor scaled to 0, wait_healthy with a 40 s limit): old wait printed 'healthy after 28 s' and healthy-without-processor; new wait printed wait-refused; processor rolled out again afterwards"
        status: pass
      - kind: other
        ref: "cluster.fish run -- true, then cluster.fish run -- test_mode.fish run -- true: wait-passes printed (healthy after 10 s live, 5 s live, a test report reached the console stream, healthy after 13 s after the restore)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The stack specs assert the Clean event log: a burst with duplicates and an impossible jump gives one copy and no jump on the Clean log, the raw log keeps every message, the map draws no point for the jump"
    requirement: CLEAN-02
    verification:
      - kind: other
        ref: "pnpm --dir tests/browser run lint: exit 0"
        status: pass
      - kind: e2e
        ref: "playwright --grep @emulator in test mode: never reached a result (see Verification)"
        status: not-run
    human_judgment: false
  - id: D3
    description: "A standing Vehicle's trail head neither flickers nor vanishes against the 3 s playhead delay"
    requirement: CLEAN-03
    verification: []
    human_judgment: true
    rationale: "The plan's human-check; visual, on the live feed with the cluster held open. Not done."
---

# Phase 3 Plan 12: The health wait sees the console stream; stack specs read the Clean log Summary

**`wait_healthy` now fails when no `vehicle-position` event reaches the console stream (shown against the real cluster with the processor at zero replicas), and the burst and property specs now read the Clean topic next to the raw one; the specs were written and linted but never ran, because the host could not keep the cluster up.**

## Performance

- **Duration:** about 115 min wall, of which roughly 90 min were waits on a cluster that kept restarting
- **Tasks:** 2 of 2 written and committed; Task 1 verified against the cluster, Task 2 lint-verified only
- **Files:** 6 modified and one todo moved, over 2 commits

## Accomplishments

- `state.fish`: `cluster_stream_carries_position` opens `/api/v1/vehicle-positions/stream` for `cluster_stream_probe_seconds` (10) and succeeds on a line `event: vehicle-position` (the running server writes `event:vehicle-position`, so the pattern allows both spellings; a `vehicle-backlog` frame does not match). In test mode it publishes the warm-up one second after the stream opened, in a job of its own, and waits for it. `wait_healthy` calls it once the console answers. The end-offset helper and `cluster_topic` are removed; nothing else used them.
- The warm-up carries `lat`, `long` 24.9400 and a millisecond `tst`, and alternates latitude 60.1700 and 60.1701 between probes (the processor drops the same position within 3 s). The comment beside the warm-up topic says its Vehicle is now drawn on the map in test mode. The header comment defines healthy anew and its tested and not-tested list is updated.
- `overlay.fish`: `wait_for_test_ingest` uses the same probe.
- `event-log.ts`: `readEndOffset` and `readKeys` take a topic (default the raw one); `CLEAN_TOPIC` exported. `publish-scenario.ts`: a position report may carry `wait_seconds` (the schema already had it); `SENTINEL_WAIT_SECONDS = 5` is used by the burst spec's sentinel and the property specs' own.
- `feed-burst.spec.ts`: Vehicle A gets `a-jump` (60.18, 24.94, one second before the start, published between a3 and a4). Expected, as literals: raw A 7 and B 4, Clean A 4 and B 3, one trail each, A 4 points and B 3. `feed-properties.spec.ts`: the first property also expects one Clean record per distinct report of each Vehicle, counted from the generated sends.
- The folded todo is in `completed/` with its Solution rewritten.

## Task Commits

1. **Task 1: the health wait requires a record on the console stream** - `5c2fce0` (feat)
2. **Task 2: the stack specs assert the Clean event log** - `84c8601` (test)

## Verification

| Command | Result |
| --- | --- |
| Defect, before the change: processor at 0, `wait_healthy` with a 40 s limit, cluster already open and held | **`healthy after 28 s (end offset 15427927 -> 15435385)`, then `healthy-without-processor`, exit 1** |
| Same command after the change, through `cluster.fish run --` | **`wait-refused`, exit 0; the processor was rolled out again by the EXIT trap** |
| `fish -n` on both scripts, then `cluster.fish run -- true`, then `cluster.fish run -- fish scripts/cluster/test_mode.fish run -- true` | **`wait-passes`** (live 10 s and 5 s; `a test report reached the console stream`; restore 13 s) |
| `pnpm --dir tests/browser run lint` | exit 0 |
| `tsc --noEmit` in `tests/browser` | exit 1, only TS2591 (no `@types/node` in that package: `node:*` modules and `process`), none from these changes; not a gate step |
| `fish scripts/checks/gate.fish --fast` | passed before each commit |
| `fish scripts/cluster/cluster.fish run -- fish scripts/cluster/test_mode.fish run` (the plan's second command) | **not passed, never reached a result. Run 1 and 2: the ingest rollout timed out at 180 s in `apply_test_overlay`; run 3: setup passed ("a test report reached the console stream") and all 5 specs failed in 0.4 to 2.2 s at `page.goto` (`ERR_EMPTY_RESPONSE`), `console-server` being restarted. Then two `test_mode.fish enter` attempts failed in `cluster.fish open`'s 300 s health wait** |

The first defect run through `cluster.fish run --` also never ran its command: its outer 300 s health wait failed on the same overloaded cluster. I ran the same `bash -c` directly with the cluster open and held, which is the same command without the wrapper's own wait.

**Why the browser specs have no result.** The host ran out of memory during the work: swap 2048 of 2048 MB used, 90 to 150 MB free, memory PSI `full avg60` 12.7 %, load 9 to 30. Pods were killed by their probes: the Schema Registry (liveness `timeout=1s`, exit 143, 27 restarts), `console-server` (16 to 17 restarts) and the Strimzi operators; with the Registry down the ingest could not start and the console received nothing. After deleting the Registry and console pods to reset their back-off, they were still not ready 6 minutes later. I closed the cluster (paused, hold removed; live-feed overlay, the last restore had applied it). This is a reading of the host, not a finding about the specs or the wait. Details and the one command that closes it are in `deferred-items.md`.

**So the plan's acceptance criteria are met in part:**
- Met: before the change the second command printed `healthy-without-processor`, after it `wait-refused` (both above); `wait-passes` in live and test mode; the processor is running again.
- Not met: "Both commands pass" (the stack spec never ran); "the cluster ends on the live feed" (it ends paused on the live-feed overlay, not shown healthy).
- Not done: the Task 2 human-check (a standing tram or metro for a minute on the live feed).

## Tests: seen failing first

- The health wait: the failing direction was shown (above) against the real cluster, as the plan asks; no fake of the cluster.
- The specs: not shown failing or passing. The burst spec's expected values (raw A 7 and B 4, Clean A 4 and B 3, 4 and 3 trail points) are the plan's literals, never read from the stack; they have not been compared with a real run. The jump report is 60.18 against a3's 60.1709, about 1,010 m in one second, against `max_speed_ms = 60`; a4 at 60.17135 is about 50 m from a3 in two seconds.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The probe publishes from the parent, not inside the job**
- **Found during:** Task 1, design.
- **Issue:** the alternating latitude is a global counter; a counter changed inside a backgrounded `begin ... end &` is lost to the parent shell, so every probe would have published the same position.
- **Fix:** the counter is flipped in the probe function before the job starts and the latitude is passed to `publish_test_warmup` as an argument. The plan's "publish_test_warmup" takes the latitude now.
- **Files modified:** `scripts/cluster/lifecycle/state.fish`
- **Commit:** `5c2fce0`

### Not as the plan said

**2. The plan's second verify command was run without the `cluster.fish run --` wrapper for the "before" demonstration**, see Verification. The "after" demonstration went through the wrapper as written.

**3. `requirements-completed` is empty.** CLEAN-01, CLEAN-02 and CLEAN-03 are not marked complete: the plan's own end-to-end proof of success criterion 2 did not run. The earlier plans' evidence stands on its own; the phase verifier decides.

**Total deviations:** 1 auto-fixed, 2 not as written. **Impact:** Task 2's proof is missing.

## Known Stubs

None.

## Threat Flags

None. T-03-28 (a health wait passing on a broken path) is mitigated and shown: refused with the processor at zero replicas. T-03-29 (the check leaving the processor scaled down) is mitigated by the EXIT trap, and the processor was running after both runs. T-03-SC: no package installed.

## Not touched, worth a look

- `scripts/cluster/test_mode/overlay.fish` gives the ingest rollout 180 s in both `apply_test_overlay` and `restore_real_overlay`; on this host it needed more while the Registry was restarting. A restore that fails leaves the cluster held open and the message says what to run; each failed run needed a manual wait for the ingest. I did not change the limits.
- The Schema Registry's probes (`timeout=1s`) and the node's memory are the likely cause of the restarts above; not investigated further, out of this plan's files.
- `.planning/WINDOWS.md` holds two new `unrun-verify` entries from this plan next to changes that were there before; I did not commit that file.

## Next Phase Readiness

Plan 13 can proceed on code. Before the phase closes, someone has to run the stack specs on a healthy host: `fish scripts/cluster/cluster.fish run -- fish scripts/cluster/test_mode.fish run`, expecting "5 passed", and compare the burst spec's counts with what the stack really writes.

## Self-Check: PASSED

- Files: `scripts/cluster/lifecycle/state.fish` contains `vehicle-position` and no `_cluster_end_offset` or `cluster_topic`; `tests/browser/event-log.ts` exports `CLEAN_TOPIC`; the todo is in `completed/` and absent from `pending/`.
- Commits: `5c2fce0` and `84c8601` are ancestors of HEAD.
