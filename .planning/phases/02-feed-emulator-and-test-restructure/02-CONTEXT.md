# Phase 2: Feed emulator and test restructure - Context

**Gathered:** 2026-12-03
**Status:** Ready for planning

<domain>
## Phase Boundary

The goal and success criteria of "Phase 2" in `.planning/ROADMAP.md` (EMU-01, EMU-02, VER-11, VER-12, VER-13), plus the
pipes and filters refactor the user folded in.
</domain>

<decisions>
## Implementation Decisions

### Test mode and the live feed
- **D-01:** One command applies the test overlay, runs the tests and restores the real overlay, also on failure. A second
  command leaves test mode on for manual play.

### Scenarios
- **D-02:** A scenario is data in one JSON format, the only contract the publisher reads. Its model is designed with the
  `data-modeling` skill.
- **D-03:** Tests mostly generate scenarios (property testing) and assert rules that always hold: the event log keeps every
  copy sent; one vehicle per identity on the map; a scenario with and without repeats gives the same trails. The user: "it's
  better for it to be a somekind of mapping where the actual results are being generated, i.e. property testing".
- **D-04:** Hypothesis inside `hfp-feed-ingest`, a Java property-testing library (to be chosen) inside `console-server`,
  fast-check for the browser tests. Many cases at service level; only a few generated runs on the full stack, beside fixed
  hand-written examples. Every run prints its seed.
- **D-05:** An assertion never recomputes the code's logic to get its expected value; use counts and comparisons.

### Refactor
- **D-06:** The pipes and filters refactor comes after the restructured tests are in place. Scope:
  `.planning/todos/pending/2026-12-03-fold-the-pipes-and-filters-refactor-into-phase-2.md`.

- **D-11:** The `console-server` refactor follows
  `/home/andre/dev/custom-ai-skills/docs/reference/architecture-presets/pipeline-java.md`, replacing the
  `PositionSink` and `SseEmitter` split. The user: "we need to include that refactoring instead".

- **D-12:** Both `stream/` and `web/` of `console-server` move under `adapters/`.

### After research (2026-12-03, `02-RESEARCH.md`)
- **D-07:** Build a small patched Mosquitto image from the digest-pinned official one; no accepted findings.
- **D-08:** The schema compatibility check and the per-push image build and scan move into the main gate workflow
  before the thin-path workflow is deleted.
- **D-09:** The ingest crash on input that parses (out-of-range integer, extreme timestamp) is fixed in this phase,
  narrowly.
- **D-10:** A service's integration tests (VER-12) run against real running dependencies, not in-process stand-ins. The
  user: "if we can run tests against real thing, we should". This narrows D-04: many generated cases are for pure
  logic; generated runs that touch a real broker are few.
- **D-13:** The ingest's integration tests (plan 02-09) run the patched `mosquitto:dev` of D-07, not the official image.
  Source: the plan 02-01 checkpoint. The user's reply reached the executor only as a coordinator's message quoting
  "apprved"; reading it as the recommended pick of each question (here Q2, the patched broker) is an interpretation.
  That relayed reply did not open plan 02-01's blocking gate for the new artifacts.

### Claude's Discretion
- Whether a service's integration tests get their real broker and registry from containers started by the test or from
  the cluster.
- The host reaches Mosquitto by port-forward, so no new port is exposed.
- How a test reads the event log, and how many generated full-stack runs fit this host.

</decisions>

<canonical_refs>
## Canonical References

- `.planning/ROADMAP.md`, `.planning/REQUIREMENTS.md` — goal and requirements
- `.planning/v1.0-replan-design.md` — what is built, non-goals and anti-goals
- `docs/engineering-practices/CONSTITUTION.md`, `docs/engineering-practices/ENGINEERING_PREFERENCES.md`
- `/home/andre/dev/custom-ai-skills/docs/reference/architecture-presets/pipeline-python.md` — the ingest's target layout
- `.planning/todos/pending/2026-12-02-hold-the-ingest-layering-rule-with-an-import-linter-contract.md`
</canonical_refs>

<code_context>
## Existing Code Insights

- `services/hfp-feed-ingest/src/hfp_feed_ingest/settings.py` already takes `mqtt_host` and `mqtt_port` from the
  environment; EMU-02 asks for a boolean test setting on top.
- `tests/e2e` has five cases that each need a new home before removal (VER-13): one positive, four negative.
- `tests/browser` holds the existing Playwright project.
- The cluster is paused by default: anything needing it runs through `scripts/cluster/with_cluster.fish`.
- A stop and start of the cluster was seen to empty the Kafka topic.
</code_context>

<deferred>
## Deferred Ideas

Property tests for duplicate removal and impossible jumps belong to Phase 3's `refinement-processor`.
</deferred>
