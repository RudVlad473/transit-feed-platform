---
phase: 03-refinement-processor-live-path
plan: 13
subsystem: docs, verification
tags: [diagrams, rushmore-update, performance, d-09, full-gate, stack-specs, live-specs, clean-01, clean-02, clean-03]
requires:
  - phase: 03-refinement-processor-live-path
    provides: plans 03 to 12 (the hexagonal layouts, the processor, the Clean log, the health wait, the stack specs) and SPIKE-06's PASS verdict
provides:
  - "both position-flow diagrams show the test broker and the scenario publisher, dashed and labelled test only; the system diagram shows the built live cleaning path and the Clean topic"
  - "Constitution, Router, Tooling Proposals, PERFORMANCE, CONVENTIONS and README describe the repository as built"
  - "one recorded run of the full gate, the image scan, the stack specs and the live specs, and the D-09 reading on the live feed"
affects: [phase-03-verification]
status: complete
plan_head_before: c0a1afcbc10c39d24e1206d5e853d6c748d23d54
plan_head_after: e5739190f88a68c397a6e583e80066c792dec325
actuals:
  tokens: 27442
  tasks: 3
  commits: 3
tech-stack:
  added: []
  patterns:
    - "the Constitution's Enforcement cells name the ArchitectureTest rule or the import contract that holds a row, and say what stays review-only"
key-files:
  created: []
  modified:
    - docs/diagrams/domain/position-flow.dfd.md
    - docs/diagrams/system/position-flow.dfd.md
    - docs/engineering-practices/CONSTITUTION.md
    - docs/engineering-practices/PERFORMANCE.md
    - docs/rushmore/entity-router-polyglot.md
    - docs/rushmore/tooling-proposals.md
    - docs/stack/CONVENTIONS.md
    - README.md
key-decisions:
  - "The four names StreamSubscriber, OpeningSseEmitter, SendPermitLease and the Python Producer suffix are recorded as `unapproved` role words and stay so: promoting one to `listed` is the user's decision."
  - "The target is not changed: both shares read 1 and the memory is under the PASS bar, so no stop was needed. The 5 s bucket of the recording rule stays."
requirements-completed: []
duration: "about 2 h wall (start not recorded; estimated from the first diagram render at 21:51 UTC), most of it waiting on the gate and the cluster runs"
completed: 2026-12-07
coverage:
  - id: D1
    description: "Both position-flow diagrams show the test broker and the scenario publisher, marked test only, and the system diagram shows the built Clean path"
    requirement: CLEAN-01
    verification:
      - kind: other
        ref: "merman-cli batch of both files, both PNGs read; grep -qi test.only on both; grep -c hfp.vehicle-position.clean.v1 on the system diagram prints 1: diagrams-ok"
        status: pass
    human_judgment: false
  - id: D2
    description: "The engineering records describe the hexagonal layouts, the processor, the SQL ban, the Clean topic, the health definition and the gate steps, with no old name left"
    requirement: CLEAN-01
    verification:
      - kind: other
        ref: "the plan's two commands: records-ok and old-names-gone (rg count of PipelineConfig, StageAgeObserver and adapters.web, .stream, .kafka in docs/engineering-practices, docs/rushmore and README.md is 0)"
        status: pass
    human_judgment: false
  - id: D3
    description: "At least 95% of reports reach console-server within 5 s under the PASS verdict, processor included, on the live feed, and the processor stays within 1,500,000,000 bytes"
    requirement: CLEAN-02
    verification:
      - kind: other
        ref: "cluster.fish run -- bash reading.sh (the plan's command extended to print both shares, the memory and the drop counter): verdict=PASS le=5.0, share 1 at 5.0 and 10.0, 65,281 reports, working set max 1,437,065,216 bytes, sli-ok"
        status: pass
    human_judgment: false
  - id: D4
    description: "The full gate, the image scan, the stack specs and the live specs have run once"
    requirement: CLEAN-01
    verification:
      - kind: other
        ref: "gate.fish --full: 48 step lines PASS, none FAIL or SKIP, exit 0; gate.fish --images: build-images and trivy-images PASS"
        status: pass
      - kind: e2e
        ref: "cluster.fish run -- test_mode.fish run: 5 passed (7.1m); playwright --grep @live --grep-invert 'a building tile already received': 13 passed (4.5m)"
        status: pass
    human_judgment: false
---

# Phase 3 Plan 13: Diagrams, records, one full run and the D-09 reading Summary

**Both diagrams and all engineering records now match the built live path, and one run of everything passed on a host with a full swap: the full gate (48 steps), the image scan, 5 stack specs, 13 live specs, and a 10-minute reading on the live feed with both shares at 1 and the processor at 1,437,065,216 bytes under the 1,500,000,000 bar. The reading was taken at night load (about 187 reports/s), so it says nothing about the daytime peak.**

## Accomplishments

- Diagrams: a `Test only` subgraph with the scenario publisher and the test broker, both drawn with a dashed stroke at 0.6 opacity, dashed edges to the ingest, and the words "test only" in every label, so the mark survives a renderer that ignores opacity. The domain diagram names no tool. The system diagram names `hfp.vehicle-position.clean.v1`, marks the live cleaning query and the Clean event log built and the archive query, the lake and the range request not built, and replaces the unmeasured note with a short section of SPIKE-06's figures. Both PNGs were rendered and read: the test nodes are visibly marked and no label overlaps.
- Constitution: a `### Role words` block (it had none; the nine core words, the Java, Python and TypeScript spellings, and four `unapproved` words), the processor's test, mypy and import-contract commands in Sections 2 and 3, the SQL ban pointed at `sgconfig.yml` and its header, the processor workload and Clean topic and the stream-based health definition in Section 6, and Enforcement cells that name the `ArchitectureTest` rule, the import contract or the ast-grep rule that holds a row. The layering sentence "review-only until it has a contract" was stale and is replaced.
- Router: the pipeline rows (Python stage, order and port; Java class, filter and port) are replaced by use case, port and driving-adapter rows; controller, filter, emitter, configuration and Kustomize rows follow the code (`adapter/out/stream`, `PositionIntakeConfig`, `local/1-operators` to `3-services`).
- Tooling Proposals: import-linter and the ast-grep rules with `TID251` as wired rows. PERFORMANCE: the drop counter and memory rows, the cut-over note, the bars and the recorded reading. CONVENTIONS: the Totality: Python heading and sentences cover `refinement-processor`, said as the code is (no `assert_never` over `DropReason` exists yet). README: the service, its commands, the status lines, and the gate's step count (40 to 48, measured).

## Task Commits

1. **Task 1: diagrams** - `c0e1e11` (docs)
2. **Task 2: rushmore update, PERFORMANCE, README** - `30f98c1` (docs)
3. **Task 3: the run and the reading** - `e573919` (docs)

## Verification

| Command | Result |
| --- | --- |
| Task 1 verify (both renders, the two greps) | `diagrams-ok`; `grep -c hfp.vehicle-position.clean.v1` on the system diagram prints 1 |
| Task 2 verify, command 1 and 2 | `records-ok`, `old-names-gone` (HEAD was 9, now 0) |
| `fish scripts/checks/gate.fish --full` | exit 0, `gate: full passed`, 48 step lines PASS (including `sql-strings`, `mypy-refinement-processor`, `import-linter-refinement-processor`, `pytest-refinement-processor`, `pytest-refinement-processor-integration`, `gradle-check`, `trivy-fs`), no FAIL or SKIP line. Memory pressure stayed low during it |
| `fish scripts/checks/gate.fish --images` | exit 0, `build-images` and `trivy-images` PASS |
| `cluster.fish run -- fish scripts/cluster/cluster.fish up` | exit 0, `up in 116 s`; the memory pressure watcher saw `full avg10` 40 % at some point during it |
| `cluster.fish run -- fish scripts/cluster/test_mode.fish run` | **5 passed (7.1m)**: burst 1, malformed 41.1 s, properties 4.0 m, 47.5 s, 41.0 s; the live feed restored (`healthy after 2 s`) |
| `cluster.fish run -- pnpm --dir tests/browser exec playwright test --grep @live --grep-invert "a building tile already received"` | **13 passed (4.5m)**, including "the map zooms in under the pointer" (33.8 s) and "the trails run without a console error" (33.1 s); the longest was the page contacts case at 41.5 s |
| The D-09 reading, `cluster.fish run -- bash reading.sh` | `verdict=PASS le=5.0`, share 1 at both bounds, `sli-ok`, exit 0 (details below) |

The reading, taken 23:33:49 UTC on 2026-12-06, 11 minutes after the cluster was unpaused on the live feed:

| Measure | Reading | Bar (PASS) |
| --- | --- | --- |
| Share within 5 s | 1 | 0.95 |
| Share within 10 s | 1 | recorded as asked |
| Reports in the 10 minutes | 65,281 (dropped 46,914) | |
| Processor working set, `max_over_time` over 10 minutes | 1,437,065,216 bytes | 1,500,000,000 |

## Not shown by these runs

- **Night load.** The reading is at 01:33 local, about 187 raw reports/s, against the spike's 1,200. It does not cover the daytime peak.
- **The memory margin is 62.9 MB (4.2 %)** and the working set includes page cache. The built processor at 187 reports/s is above the 1.32 to 1.34 GB the representative job peaked at under 1,200 reports/s. Worth a second reading at a busy hour before the phase closes.
- **The one-hour SLI read 0.889** at the same moment. Windows of 10 minutes over the two hours before read 0.265 to 0.998, below 0.95 where they overlapped a redeploy, test mode or the resume from a pause. The cause is not isolated (a processor restart replaying from its checkpoint is a candidate). The reading the plan asks for, the 10 minutes after a settled resume, passed.
- **Not run:** the plan excludes "a building tile already received" from the live specs, and it was not run. The two human-checks (03-11 reconnect, 03-12 standing vehicle) were not part of this plan and are still open. `/review-tests --depth full`, `/rushmore review` and `/review-comments` are the phase verification step's, not this plan's, and were not run.
- The commands of Section 2 and 3 for the processor were each run as steps of `gate.fish --full`; the docs say "2026-12-07" for them (the gate crossed local midnight, 22:00 UTC).

## Deviations from Plan

### Auto-fixed Issues

None needed a code fix; nothing failed.

### Not as the plan said

**1. The two diagrams render into separate directories** (`build/diagrams/domain`, `build/diagrams/system`) because both files are named `position-flow.dfd.md`, and the second render overwrote the first PNG in the plan's single `build/diagrams`. `build/` is git-ignored.

**2. Task 3's third command ran as three calls** (`up`, the stack specs, the live specs), each through `cluster.fish run --`, with output in `build/03-13-*.log`, so that each result could be read; the fourth command ran as `reading.sh`, the plan's command plus the 5 s and 10 s shares, the count, the memory and the drop counter, in one session. Its verdict check, `sleep 660`, query and `>= 0.95` test are the plan's.

**3. [Rule 2 - missing record] The Constitution had no `### Role words` block**, so the four unapproved words had nowhere to be recorded. The block was added per the rushmore update step (all core and language words). Its statuses for the four words are `unapproved`, as the plan says; I did not promote any.

**4. Prettier was run on the Constitution, the Router and Tooling Proposals** so the edited tables are column-aligned. At HEAD only the Contract/Transfer tables of the first two differed from Prettier's output; they are now aligned too, which is most of the diff size of `30f98c1`. Prose is unchanged (`--prose-wrap preserve`).

**5. README says 48 gate steps** (was 40), counted from the `PASS` lines of `--full` that end in a bare step name.

**Total deviations:** 1 added record, 4 not as written. **Impact:** none on a result.

## Known Stubs

None.

## Threat Flags

None. T-03-30 (test mode left on): the live specs and the reading ran last, after the restore printed `healthy after 2 s`; the reading session's health probe passed with a `vehicle-position` event and published no warm-up, which it does only in test mode. I did not read the ingest's log line. The cluster ended paused. T-03-SC: no package installed.

## Open items

- Role-word decisions for `Subscriber`, `Emitter`, `Lease` and `Producer` (and `Processor` for `VehicleCleaningProcessor`, which I did not record).
- A second reading at a busy hour; the cause of the low 10-minute shares after a redeploy or resume.
- Unchanged and not mine: the 03-11 reconnect human-check, the 03-12 standing-vehicle human-check, WINDOWS.md entries 6 to 8, `.planning/WINDOWS.md`, `.planning/state.json` and `.dispatch/` unstaged.
- CLEAN-01, CLEAN-02 and CLEAN-03 stay unchecked in REQUIREMENTS.md: two human-checks and the phase verification step are still open.

## Self-Check: PASSED

- Commits `c0e1e11`, `30f98c1` and `e573919` are ancestors of HEAD (`e573919`).
- All eight files of `files_modified` exist; the Constitution holds the `### Role words` block and PERFORMANCE.md the reading of 2026-12-06.

## Review warnings (rushmore review, phase 03, partial coverage: about 100 of 216 files)

- W17: the Constitution Section 6 copies the 5,548 MB figure from `up.fish`.
- W17: the panel classes are repeated in `trail-control.tsx` and `vehicle-legend.tsx` (commit f9f5f19, a user decision to inline them).
