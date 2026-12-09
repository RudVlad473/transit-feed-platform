---
phase: 04-live-map-hardening
plan: 22
subsystem: docs
tags: [diagrams, dfd, mermaid, prometheus, fluent-bit, telemetry]

requires:
  - phase: 04-live-map-hardening (plan 17)
    provides: "the gate and the cluster state the diagrams describe"
  - phase: 04.1-remote-nonprod-and-test-loop
    provides: "deploy/overlays/nonprod, which brings up Prometheus and Fluent Bit"
provides:
  - "docs/diagrams/system/position-flow.dfd.md: the main DFD now carries a Telemetry and logs group"
affects: []

actuals:
  tokens: 1400
  tasks: 1
  commits: 1
plan_head_before: add0544331e27a9c34da7bab434ff407b9392f26
plan_head_after: ed992939654042f001851358f38c2c49c3acff6a

tech-stack:
  added: []
  patterns:
    - "Telemetry and logging are drawn in the main DFD, in its own notation, not in a second diagram (user instruction 2026-12-09)"

key-files:
  created: []
  modified:
    - docs/diagrams/system/position-flow.dfd.md
    - .planning/phases/04-live-map-hardening/04-22-PLAN.md

key-decisions:
  - "Telemetry goes into docs/diagrams/system/position-flow.dfd.md, the diagram with technologies; the domain diagram stays untouched because it bans tool names (the plan said so before the instruction, and the instruction named 'the main DFD' without saying the domain one)"

patterns-established: []

requirements-completed: []

coverage:
  - id: D1
    description: "The main DFD shows each Prometheus scrape job with the series it keeps, the recorded ratio, and Fluent Bit tailing the namespace's container logs into its PVC"
    verification:
      - kind: other
        ref: "read against deploy/base/prometheus/prometheus.yml, rules.yml, statefulset.yaml and deploy/base/fluent-bit/fluent-bit.yaml, daemonset.yaml, pvc.yaml at base add0544; every scrape job, kept-series regex, interval, retention and rotation figure on the diagram matches"
        status: pass
    human_judgment: false
  - id: D2
    description: "A separate subagent judged every diagram under docs/diagrams from its rendered image"
    verification:
      - kind: manual_procedural
        ref: "NOT RUN: this executor has no subagent tool, and the plan assigns the review to the orchestrator"
        status: unknown
    human_judgment: true
    rationale: "the plan requires a reviewer that did not draw the diagrams"

duration: 40min
completed: 2026-12-09
status: complete
---

# Phase 4 Plan 22: Telemetry and logging in the main DFD Summary

**`docs/diagrams/system/position-flow.dfd.md` now draws the four Prometheus scrape jobs (with the series each keeps), the recorded 5 s ratio, and Fluent Bit tailing the namespace's container logs into its PVC, as one "Telemetry and logs" group in the main DFD; there is no separate telemetry view.**

## Performance

- **Duration:** about 40 min
- **Completed:** 2026-12-09
- **Tasks:** 1 of 2 (task 2, the independent review, is the orchestrator's and was not run)
- **Task commits:** 1

## Task Commits

1. **Task 1: the telemetry and logging infrastructure in the main DFD** - `ed99293` (docs)

## What changed

The group holds Prometheus, its time-series store (PVC `data-prometheus-0`, 7 days or 1700 MB), Fluent Bit and its log files (PVC `fluent-bit-logs`, 100 MB a file, about 2.1 GB in all). Three external boxes feed or read it: the kubelet's cAdvisor endpoint, the container log files the runtime writes on the node, and a Reader. Nine arrows were added, after the existing 16, so the test-only `linkStyle 14,15` is unchanged. A "Telemetry and logs" section after the diagram says what each job keeps and how the stores are read.

A first version of this was a separate `telemetry-flow.dfd.md`, linked from the position flow. The coordinator's instruction of 2026-12-09 arrived before that file was committed; I folded its content into the main DFD, deleted the file, and `rg telemetry-flow docs` finds nothing. The plan's `files_modified`, `must_haves` and Task 1 now name the main DFD.

What I read in `deploy/` at `add0544` and drew: jobs `console-server` (5 s, `stage_age_*|ingest_to_console_*|staleness_seconds`), `refinement-processor` (15 s, `position_reports_dropped_total`), `hfp-feed-ingest` (15 s, `rejected_total|ignored_total|ignored_mode_total`), `cadvisor` (15 s, HTTPS with the ServiceAccount token, eight series, namespace `hsl-platform`) and Prometheus's own process (15 s, not drawn as a loop, said in the prose); one recorded rule `hsl:report_reached_console_within_5s:ratio_1h`; Fluent Bit's `tail` of `/var/log/containers/*_hsl-platform_*.log` with its own pod excluded, and the `file` output rotated by size. The readers are from `docs/engineering-practices/PERFORMANCE.md` "Reading the live readings" (API-server service proxy for Prometheus, `tar` over SSH then `duckdb` for the logs). Nothing from `deploy/k3d` or an older diagram was copied.

## Verification run

- `merman-cli batch <file> -f png` on all four Mermaid blocks under `docs/diagrams` (the domain DFD, the system DFD, the rules flowchart, and the earlier separate telemetry view before it was folded in), and each image read. All render, exit 0. The rules flowchart is rasterized down from 2324x6906 to 1379x4096, which makes its small text hard to read at that size (pre-existing, not changed here).
- `fish scripts/checks/gate.fish --fast`: passed, run before the commit and again by the commit's own hook on the final tree.
- `markdownlint-cli2` on the file reports MD013 line-length errors on prose lines; the file's earlier prose lines were already over 80 characters and the gate has no markdownlint step, so I left them.

## Not done: the independent visual review (task 2)

I could not run it. This executor has no subagent tool, and the plan says the orchestrator spawns the reviewer. I am not substituting my own grading for it. The checkpoint is open: nothing in this file is a finding from an independent reviewer.

My own observations from reading the renders, which are not that review:

- **Density (the instruction asks me to say so).** The main DFD is now tall (2077x2540 as rendered) and 25 arrows. It is readable, but two of the new edges are long: `hfp-feed-ingest` to Prometheus and `refinement-processor` to Prometheus run from the top of the page past the Silver group to the bottom. What I tried: the first separate view (rendered cleanly, no crossings, then folded in as instructed), and in that view collapsing three dashed "stdout lines" arrows into one. In the merged diagram I did not try other layouts (for example `LR`, or moving the group) because that changes the whole diagram; I did not split it back out.
- **Overlapping labels in Bronze.** "valid stop reports: Avro" and "invalid: dead-letter" overlap in the render. I did not check whether this predates this plan.
- **Edge labels sit on top of the line** in several places (the renderer's behavior across all four diagrams).

## Deviations from Plan

**1. [Instruction from the coordinator, 2026-12-09] No separate telemetry diagram.** Task 1 as written asked for `telemetry-flow.dfd.md` linked to the position flow. Replaced by drawing into the main DFD. Plan edited in the same commit.

**2. [Rule 1 - Bug in the plan's figure] "17 arrows".** The position flow had 16 arrows when I counted them (links 0 to 15), not 17. The sentence that carried the number was removed with the separate view, so no document states it.

## Open for the user

- **The domain diagram is untouched.** I read "the main DFD" as the system diagram with technologies, since the plan says the domain one bans tool names. If you meant that one to show telemetry as well, it needs boxes with no tool names (for example "Collect readings", "Collect logs"); say so and it is a small follow-up.
- **The independent review (task 2)** is open until the orchestrator spawns it. Consequence of leaving it: the diagrams ship with my own unreviewed layout judgment, including the two long edges above.

## Known Stubs

None.

## Threat Flags

None. Documentation only.

## Independent review (task 2)

Run by the orchestrator through a fresh subagent that rendered all three diagrams with `merman-cli` and read the images
(2026-12-09). The telemetry group matched `deploy/base/prometheus` and `deploy/base/fluent-bit` on every checked point.

| # | Finding | Status |
|---|---|---|
| 1 | `system/position-flow.dfd.md` renders 2077x2540 px; at 800 px the text is about 6 px (blocking readability) | open: the user's instruction is one main DFD, so the telemetry group was not split out; the reviewer's fallback (drop the `kubelet`, `nodelogs` and `Reader` boxes, name them in arrow labels) is not applied |
| 2 | The three service-to-Prometheus edges are the longest and cross others | open, same cause as 1 |
| 3 | Labels on the ingest's Bronze edges overlap | fixed: shortened to "invalid" and "valid stops: Avro" |
| 4 | `hfp-feed-ingest` and neighbours use U+2011 hyphens, so a text search misses the node text | open: not changed, because the non-breaking hyphen may be deliberate; check before replacing |
| 5 | No legend for the double-sided Kafka topic shape | fixed: one sentence on the page |
| 6 | `ingest-and-cleaning-rules.md` renders 1379x4096 px, unreadable at 800 px | open: the reviewer suggests splitting it into an ingest and a cleaning diagram |
| 7 | "checked" against "validated" in the Bronze title; Kafka nodes name their technology unevenly | open |
| 9 | kubelet arrow label omitted the CPU limits it keeps | fixed |
| 10 | "about 2.1 GB" is 21 files | no change needed: arithmetic is correct |

Requested by the user after the review: put the "Silver" and "Telemetry and logs" groups on one horizontal level. Done by drawing the
`console-server` scrape from Prometheus to the service (a node sits one rank below every node with an arrow into it, and `console-server`
is below Silver). The other three scrapes keep the direction of the data, so one arrow is drawn against it; the page says so and how to undo it.
Later the same day the user saw the two boxes still did not share a top and bottom edge, so two invisible boxes (`padS`, `padT`) were added to stretch
them to the same extent. The user's viewer (Zed) drew `padS` as a visible green rectangle, which merman's PNG hides; a second independent review
recommended levelling with real nodes, and the spacers were removed: Prometheus and Fluent Bit became one collector-and-store box each (the separate
"Readings" and "Log lines" boxes are gone, the volumes are named in the boxes), and the kubelet and container log files moved inside the group.
Silver and Telemetry then share a top and bottom edge in the render (2451x2047 px). The node "Every hsl-platform container" with two arrows (to the log files and to the kubelet) was added at the user's request
(the kubelet and the log files had no arrow into them). The render is then 3137x2105 px; it was checked by reading the rendered image.
The render went from 2077x2540 px to 2329x2140 px with fewer crossings in the step before that; findings 1 and 2 above were judged on the earlier layout and are not re-judged.

## Self-Check: PASSED

- `docs/diagrams/system/position-flow.dfd.md` exists; `docs/diagrams/system/telemetry-flow.dfd.md` does not (deliberate).
- Commit `ed99293` is an ancestor of HEAD.
