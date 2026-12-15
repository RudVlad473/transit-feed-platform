---
phase: 05-history-capture
plan: 16
subsystem: docs
tags: [dfd, adr, flipt, traefik, iceberg, readme, stale-statements, nonprod]

requires:
  - phase: 05-history-capture
    provides: "05-04 to 05-15 and 05-18: the flag and its reader, the front, the lake, the archive queries, the upkeep CronJob, the Constitution, NONPROD and SECURITY"
provides:
  - "position-flow.dfd.md with Flipt, the developer, HSL's broker beside the test broker, the two archive queries, the upkeep CronJob and Traefik, rendered and read"
  - "ADR-tech-0019 (Flipt read through OFREP) and ADR-tech-0020 (Traefik as the public front), a dated amendment of ADR-tech-0005 and of ADR-tech-0012"
  - "Three pointers to SPIKE-05's record (SPIKES C-021, ADR-tech-0004, CONVENTIONS) in the past tense"
  - "The processor README's archive, its two known limits and the additive-change steps; the ingest README's feed flag"
  - "No statement left in docs/, scripts/, deploy/, services/ or mise.toml that nonprod is permanently in test mode, that the live feed waits for prod, or that console-server is the only exposed Service"
affects: [phase-verification]

# estimateTokens scale (chars/4) over `git diff 296a8d3..HEAD`, .planning excluded: 52,718 characters.
actuals:
  tokens: 13180
  tasks: 3
  commits: 3
commits: 3
plan_head_before: 296a8d3fc08d48acfdf414c8028bdce8fe4e5a4a
plan_head_after: 61d9a1fb16312d7a7f22eb9b158c73a7c2d021ae

tech-stack:
  added: []
  patterns:
    - "A diagram's linkStyle indices are checked by numbering the arrow lines of the block with awk, not by counting by eye"

key-files:
  created:
    - docs/adr/tech/0019-feature-flags-flipt-openfeature.md
    - docs/adr/tech/0020-public-front-traefik.md
  modified:
    - docs/diagrams/system/position-flow.dfd.md
    - docs/adr/tech/0004-historical-writer-pyspark-iceberg.md
    - docs/adr/tech/0005-object-store-and-catalog-seaweedfs.md
    - docs/adr/tech/0012-local-cluster-k3d.md
    - docs/stack/SPIKES.md
    - docs/stack/CONVENTIONS.md
    - docs/stack/DEFERRED.md
    - docs/stack/TRIAGE.md
    - docs/engineering-practices/PERFORMANCE.md
    - docs/engineering-practices/GATE.md
    - docs/engineering-practices/CONSTITUTION.md
    - services/refinement-processor/README.md
    - services/hfp-feed-ingest/README.md
    - scripts/cluster/lifecycle/health.fish
    - scripts/feed/measure_ingest_threads.py
    - deploy/base/console-server/service.yaml
    - deploy/base/console-server/service-metrics.yaml
    - deploy/base/refinement-processor/service-metrics.yaml
    - deploy/base/hfp-feed-ingest/service-metrics.yaml
    - .planning/REQUIREMENTS.md

key-decisions:
  - "The archive is drawn as two arrows from refinement-processor to the lake, since the queries run inside the processor; the raw topics reach it by the arrows that already existed"
  - "The two todos about live HSL vehicles moved to .planning/todos/done/ with a resolution; the second one (2026-12-09) was not named by the plan"
  - "C-042 is classed Decide in TRIAGE and kept in DEFERRED with what stays open: a prod environment's hosting"

requirements-completed: [SPIKE-05, HIST-01, HIST-02, HIST-06, SC-8, SC-9]

coverage:
  - id: D1
    description: "position-flow.dfd.md shows the flag service, who flips it, what reads it, HSL's broker beside the test broker, the archive queries, the upkeep and Traefik, and every arrow keeps its style"
    requirement: SC-9
    verification:
      - kind: other
        ref: "mise run dev:render-diagram (exit 0, PNG path printed); the PNG read; awk numbering of the 34 arrows: testfeed arrows are 23 and 24, registry arrows 0 to 2"
        status: pass
    human_judgment: true
    rationale: "The PNG was read by me, downscaled to 1221 x 2576 from 1941 x 4096; text and arrow styles were legible, but no second reader looked."
  - id: D2
    description: "The ADRs, three spike pointers and READMEs carry what the phase decided"
    requirement: HIST-01
    verification:
      - kind: other
        ref: "plan verify chain (exit 0); rg -l 'SPIKE-05-iceberg-seams' prints the three paths; rg 'checked in spike C-021' and rg 'always in test mode' in the ingest README print nothing"
        status: pass
    human_judgment: false
  - id: D3
    description: "No document, comment or task description says nonprod is permanently in test mode, that the live feed waits for prod, that the server is reached only over SSH, or that console-server is the only exposed Service"
    requirement: SC-9
    verification:
      - kind: other
        ref: "the plan's rg over docs scripts deploy services mise.toml: 11 lines at the start, none at the end; kustomize build deploy/overlays/nonprod/3-services identical before and after (diff exit 0)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The statements written into the ADRs and READMEs are true of the repository and of the earlier plans' readings"
    verification:
      - kind: manual_procedural
        ref: "each fact read against deploy/, settings.py, create_history_tables.sql and the SUMMARYs of 05-01, 05-04 to 05-06, 05-10 to 05-14 and 05-18 before it was written; Traefik's Gateway API statement read through Context7"
        status: pass
    human_judgment: true
    rationale: "Read by me, not by a second reviewer, and nothing ran the cluster in this plan; a wrong sentence fails no check."

duration: not timed
completed: 2026-12-15
status: complete
---

# Phase 5 Plan 16: The documents outside the Constitution match the phase Summary

**The system diagram shows the flag service, the history path and the public front; ADR-tech-0019 and 0020 record the flag service and the front; the processor README states the archive's limits and how a new field reaches the table; and no statement left says nonprod is permanently in test mode.**

## What was done

**Task 1 (tracer), 88871aa.** One edit of `position-flow.dfd.md` added: Traefik between `console-server` and the browser (the map and the time cursor now pass through it, four arrows for two); Flipt (flag `live-feed`, a cylinder), the developer who flips it "through the SSH tunnel", an arrow from Flipt to `hfp-feed-ingest` ("read every 3 s, which broker the ingest reads", OFREP / HTTP), and HSL's broker and the test broker as the two feeds, with "while live-feed is on" and "while live-feed is off" on their arrows; the two archive queries as arrows from `refinement-processor` to the lake (tables `positions` and `stop_events`, every minute), and the `history-upkeep` CronJob (02:30 UTC) acting on the lake. The test broker keeps its `testMark` fade.

- **linkStyle:** the new arrows come after arrow 5. The arrows of the two test-only links moved from 17 and 18 to **23 and 24**; the registry arrows stay **0, 1 and 2**. Checked by numbering the arrow lines of the block (`awk`): 34 arrows, 23 is `scenario -. .-> testfeed`, 24 is `testfeed -. .-> ingest`, 0 to 2 are the registry arrows. No other arrow has a `linkStyle` line; they carry the default.
- **PNG read:** `build/diagrams/position-flow.dfd/position-flow.dfd-1.png`. In it the scenario publisher and the test broker are faded with the dashed arrows to the ingest, the three schema arrows are blue and dashed, Flipt, the developer and Traefik are present with their labels, and the two archive arrows and the upkeep arrow reach the lake. The file was displayed downscaled (the render itself says "constrained from 2141x4519 to 1941x4096").
- The todo `2026-12-10-switch-nonprod-to-the-live-feed.md` moved to `.planning/todos/done/` with a resolution naming plans 05-04, 05-05 and 05-16.

**Task 2, 4bd79b3.**

- ADR-tech-0019 (new): Flipt v2.14.2 on local storage on a claim, read by the ingest alone through the OFREP provider, a failed read keeps the broker, the page private (D-10), the API unauthenticated inside the cluster (accepted), the licence line (FCL; v1.62.1's GPL-3.0 not chosen), the alternatives.
- ADR-tech-0020 (new): Traefik in `hsl-front`, ExternalName Service, IngressRoute objects (Traefik's ACME issues nothing for Gateway API listeners, which I checked against Traefik's documentation through Context7, not only the planning brief), HTTP-01 with the claim `traefik-acme`, the two public ports, the serverlb's PROXY protocol template and what it costs, what a k3d or Traefik bump rechecks, the alternatives. The limits' numbers are only linked to ADR-tech-0016's amendment.
- ADR-tech-0005: a dated amendment with SPIKE-05's result and the catalog decision (the built-in catalog kept although rule 2 was missed; SeaweedFS's limit raised to 768 MiB by the user).
- SPIKES C-021, ADR-tech-0004's Consequences and CONVENTIONS' spike line state the result in the past tense and link the record. CONVENTIONS' Iceberg line names `test_iceberg_pins.py`.
- Processor README: the archive's sink, bound, trigger and checkpoints; the upkeep; the two known limits; the additive-change behaviour with its three steps (table definition, one `ALTER TABLE ... ADD COLUMN`, restart); the departure from RESEARCH Pattern 2. Ingest README: the feed flag, `feed_source`, the three settings, and the rewritten test-mode line.

**Task 3, 61d9a1f.**

- The search of the plan printed 11 lines at the start (the plan's "HEAD=18" counted before plans 05-15 and the quick task changed the tree) and prints nothing at the end. Rewritten: the comment of `service.yaml` and of the three `service-metrics.yaml` files (Traefik is exposed beside `console-server`), `health.fish`, `measure_ingest_threads.py`, GATE.md line 20, PERFORMANCE.md lines 15, 326, 506 and the section "Where the live measurements can run", C-042 in DEFERRED and TRIAGE.
- `kustomize build deploy/overlays/nonprod/3-services` was run before and after the comment edits: **identical** (diff exit 0). So `mise run browser:page-load` was not run.
- REQUIREMENTS.md: HIST-06 states the CronJob and the rerun; SPIKE-05 and HIST-01 name the catalog result; the section's line "they stay OPEN until SPIKE-05 runs" now says it ran. The Traceability statuses are unchanged.
- `mise run gate:fast` passed before each of the three commits (and in the hook).

## Proposed sentence for the project CLAUDE.md (not edited)

Line 19 now reads: "The cluster `hsl` runs on netcup-hsl (SSH alias), always on, permanently in test mode and capped at 8 GiB." (It already says 8 GiB, not 6.) Proposed replacement:

> The cluster `hsl` runs on netcup-hsl (SSH alias), always on and capped at 8 GiB. It starts in test mode, with the ingest reading the test broker; the flag `live-feed` in Flipt switches the ingest to HSL's broker while it runs, and `mise run nonprod:run` refuses while the flag is on or cannot be read.

## Deviations from Plan

**1. [Rule 3 - Blocking] Real paths differ from the plan's.** `deploy/base/console-server/service-metrics.yaml` and the other two exist as named. `deploy/overlays/nonprod/3-services/kustomization.yaml` and `scripts/cluster/cluster.fish` needed no edit: the first already says the new thing, the second held no stale statement. The middleware file is `middleware.yaml` and the route file `ingressroute.yaml` (the quick task's renames). `test_iceberg_pins.py` is at `services/refinement-processor/src/refinement_processor/tests/`, not `tests/`.

**2. [Rule 2 - Missing] The second todo about live vehicles.** `.planning/todos/pending/2026-12-09-live-hsl-vehicles-need-the-prod-environment.md` said "the live feed waits for prod" and "permanently in test mode". The plan names only the 12-10 todo. I moved it to `done/` with a resolution (88871aa). It is one `git mv` to undo.

**3. [Rule 1] Statements the plan's search does not match, found by a wider search.** ADR-tech-0012 (an amendment: ingress is decided, two public ports, test mode is the default and not the only state); the Constitution's line "deferred (C-041, C-042)", which my C-042 change made false (now C-041 only); PERFORMANCE.md's claim that `frame-baseline` and the ingest-cost measurement can run on nonprod without live vehicles. These are small edits outside the plan's list; the Constitution edit is one token and was not followed by `rushmore update`.

**4. [Rule 1] My own text matched the plan's search.** My first wording of the four Service comments ("stay the only exposed ones") matched `only exposed one`, and ADR-tech-0004's "was checked in spike C-021" matched an acceptance search. Both were reworded and the searches re-run.

## Left out

- **Not run:** the phase verification's `/review-tests`, `/rushmore review` and `/review-comments`, and `rushmore update`/`audit`. No WARNING finding is listed, because no review was run.
- **The diagram's read** was by me alone and from a downscaled view. The `?` arrows and `lake -> refinement-processor "read"` arrow are unchanged from before; that last arrow draws a read that nothing in phase 5 does (DuckDB reads the lake by hand), and I did not remove it since the playback design may still intend it.
- **PERFORMANCE.md** keeps its dated readings that name the local cluster, "test mode" and a 6 GiB cap (lines 12, 531, 562 to 570): they record the environment of the reading. The measurement commands that go through `cluster.fish run` cannot run with the flag on; the section says how they might and that it was not tried.
- `scripts/server/harden.sh` and the `mise.toml` description say the firewall's input chain accepts SSH only, each with the Docker exception beside it; left.
- ADR-tech-0019's claim that a restart of the ingest with Flipt down starts it on the test broker follows `Settings.start_source` and nonprod's `TEST_ENVIRONMENT=true`; not run.
- Nothing was deployed or applied to the cluster. The ADRs' numbers (memory, limits, the certificate) are those of the earlier plans' SUMMARYs and the amended ADR-tech-0016, not re-measured.
- ADR-tech-0004 and the README's "latest version decoded per query start" were read from plan 05-10's objective and the code, with no new run.

## Known Stubs

None.

## Threat Flags

None. The plan changed documents and comments only.

## Self-Check

PASSED. Found: both new ADRs, the diagram, the moved todo; commits 88871aa, 4bd79b3 and 61d9a1f are ancestors of HEAD (`git merge-base --is-ancestor`).
