---
phase: 05-history-capture
plan: 15
subsystem: docs
tags: [rushmore, constitution, nonprod, security, entity-router, traefik, flipt, iceberg]

requires:
  - phase: 05-history-capture
    provides: "05-04 to 05-14 and 05-18: the flag service and switch, the public front, the lake, the archive queries, the upkeep CronJob, the limits and the amended ADR-tech-0016"
provides:
  - "Constitution Sections 1, 4, 6 and 'How to Maintain' describe nonprod with the flag live-feed, the public URL through Traefik, ports 80 and 443, Traefik's token, the archive and the upkeep"
  - "NONPROD.md sections for the feed flag, the public URL and the history, and the known limits of D-12 and of the front"
  - "SECURITY.md entries for Traefik and its vendored CRD file, Traefik's token, the Iceberg runtime jar and Flipt exceptions, and the two public ports"
  - "Router rows for history table and feature flag; CronJob, Job and IngressRoute named by the unit's words"
affects: [05-16]

# estimateTokens scale: chars/4 of `git diff 49372aa..HEAD -- docs` (27,428 characters), .planning excluded.
actuals:
  tokens: 6857
  tasks: 2
  commits: 2
commits: 2
plan_head_before: 49372aa0d032a5330a81f5c5958787fdd12cb9d3
plan_head_after: 49e4f54e3c98531277f97662ebe5050987fea2bb

tech-stack:
  added: []
  patterns:
    - "A fact the Constitution states as a rule gets its detail in NONPROD.md or SECURITY.md, and the Constitution points at it"

key-files:
  created: []
  modified:
    - docs/engineering-practices/CONSTITUTION.md
    - docs/rushmore/entity-router.md
    - docs/engineering-practices/NONPROD.md
    - docs/engineering-practices/SECURITY.md

key-decisions:
  - "The router gets two rows (history table, feature flag), not four: a CronJob, Job and IngressRoute are named by the unit's words, which the router's Kubernetes names note already says of workloads, so that note now lists them"
  - "The Constitution does not carry the phase's decision ids (D-15): the outline check reads them as history"

requirements-completed: [HIST-06, SC-8, SC-9]

coverage:
  - id: D1
    description: "The Constitution names the flag live-feed and no longer says test mode is never off, that the Bucket4j RateLimitFilter covers the endpoints, or that the server is reached only over SSH"
    requirement: SC-9
    verification:
      - kind: other
        ref: "rg -n 'live-feed' CONSTITUTION.md (4 lines); rg -n 'never off', 'RateLimitFilter', 'reached only over SSH' (each printed nothing); rg -c 'Traefik' (6)"
        status: pass
    human_judgment: false
  - id: D2
    description: "NONPROD.md states the flag, the public URL, the lake, the upkeep and the known limits of D-12 and of the front"
    requirement: HIST-06
    verification:
      - kind: other
        ref: "rg -n 'live-feed' NONPROD.md (3 lines); rg -n 'topic_recreated|offsets_lost' NONPROD.md (1 line)"
        status: pass
    human_judgment: false
  - id: D3
    description: "SECURITY.md names the Iceberg runtime jar under the processor-jar exception, Flipt, Traefik's CRD file and token, and ports 80 and 443"
    requirement: SC-8
    verification:
      - kind: other
        ref: "rg -n 'iceberg-spark-runtime' SECURITY.md (1); rg -n -i 'flipt' (2); rg -c 'ports 80 and 443' (1)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The statements written into the three documents are true of the repository as it is"
    verification:
      - kind: manual_procedural
        ref: "each fact read against deploy/, project.toml, mise.toml, .trivyignore.yaml, scripts/cluster/ and the SUMMARY frontmatter of 05-02 to 05-18 before it was written"
        status: pass
    human_judgment: true
    rationale: "Read by me, not by a second reviewer. Nothing runs these sentences, so a wrong one fails no check."

duration: not timed (PLAN_START_TIME was not captured)
completed: 2026-12-15
status: complete
---

# Phase 5 Plan 15: Constitution, NONPROD and SECURITY brought up to date Summary

**`rushmore update` ran over the Constitution for the flag live-feed, the public URL through Traefik, the archive and the upkeep, and NONPROD.md and SECURITY.md say the same at their level of detail.**

## What was done

**Task 1 (tracer), c4ac62c.** The `rushmore` skill ran in Update mode (its `update.md`, then the define-test-approve step of `init.md` and sub-step 8 of `router.md`). The Constitution's sections changed:

- **Section 1, Seams:** the Bucket4j line is now "limits are Traefik middlewares in `deploy/overlays/nonprod/4-front/`, never a servlet filter in `console-server` (amended `ADR-tech-0016`)". The ingest's `TEST_ENVIRONMENT` is its start-up broker and the flag takes over at run time. A new bullet says a switch that changes while a service runs is a Flipt flag read through OpenFeature.
- **Section 4:** Traefik joins Strimzi and Prometheus as a workload that mounts a token (Role namespaced to `hsl-front`); the firewall accepts SSH only, with ports 80 and 443 as the exception; `cluster.yaml` names the two public ports explicitly; the public URL and the serverlb's PROXY protocol are stated; the remote image bullet names Traefik, SeaweedFS and Flipt; the exceptions bullet lists the processor jars (the Iceberg runtime jar among them), Flipt and the registry image.
- **Section 6:** Steps (the `live-feed` refusal of `run`, `run-upkeep`, `open` forwarding Flipt's page), Conventions (`run-upkeep` in the subcommand list, the `4-front` stage and its vendored CRD file), Cautions (test mode replaced by the flag, a deploy keeps the flag, `feed_source` on every row, the archive and its claim, the Kafka-wipe loss, the upkeep CronJob, one lock for `deploy`, `run` and `run-upkeep`, "neither waits for prod").
- **How to Maintain:** two new triggers (a k3d pin rechecks `serverlb-nginx.tmpl`; a Traefik pin replaces the vendored CRD file), and the live-measurement bullet no longer says it waits for prod.

Checked: `check_outline.py` on the Constitution and the router (0 findings after one fix, below); the four acceptance searches (see D1); `mise run gate:fast` (exit 0 before and at the commit).

**Task 2, 49e4f54.** NONPROD.md gained "The feed flag", "The public URL" and "The history" sections, the six local-path claims, the two public ports, and three known limits (the Kafka wipe with `topic_recreated` and `offsets_lost`, the certificate lost with a cluster delete and Let's Encrypt's 5 a week, a serverlb replaced by hand). Its "Traefik disabled" line now names the one bundled with k3s. SECURITY.md gained the Iceberg runtime jar under the processor-jar exception, Flipt's accepted findings by name, Traefik with its vendored CRD file under the remote images, Traefik's token and Trivy findings under workload exceptions, and a paragraph on ports 80 and 443 under published ports. `mise run gate:fast` exit 0, run separately and again in the commit hook.

## Deviations from Plan

**1. [Rule 3 - Blocking] The router file has another name.** The plan lists `docs/rushmore/entity-router-polyglot.md`; the only router is `docs/rushmore/entity-router.md` (rushmore's router.md folds per-framework files into it). I edited that one.

**2. [Rule 1 - Plan vs. rules] Two router rows, not one per entity kind.** The router says only departures get a row and already says a workload's name is the unit's words. A CronJob (`history-upkeep`), its rerun Job and an IngressRoute (`console`) are spelled that way, so that note now lists them and gives the rerun Job's form. The quick task's Middleware row already existed. The two kinds that depart from the default got rows: a history table (plural, `snake_case`) and a feature flag (kebab-case key). **Not done:** rushmore sub-step 8 asks the user to approve each row; an executor cannot ask, so the two rows and the note edit are unreviewed by the user.

**3. [Rule 1] "(D-15)" is not in the Constitution.** The plan's truth lists the public URL "(D-15)"; the outline check flagged `history: D-15` as a decision marker, so it is removed. D-15 is cited in NONPROD.md and `.trivyignore.yaml`.

**4. [Rule 2] The Constitution names the three remote images.** `rushmore` asks for no readouts; the plan asks for the new remote images to be stated. I added one short sentence to the remote image bullet; it goes stale if one is removed.

**5. [Rule 3] The cap needed no edit.** NONPROD.md already said 8 GiB (plan 05-09 wrote it) and the Constitution states no cap.

## Left out

- No second reader checked the three documents; D4 is my reading of the repository.
- `rushmore audit` was not run (the plan asks for `update`).
- The "known limits" about Let's Encrypt (5 identical certificates a week) is the plan's figure; I did not check it against Let's Encrypt's current rate-limit page.
- The acceptance searches were run after the edits (they print nothing, or the counts in D1). The "before" direction was not run as a command: I read the three unedited lines (Constitution lines 60, 251, 327) before editing.
- Statements still stale and left to plan 05-16 (its search covers them): `docs/engineering-practices/PERFORMANCE.md` lines 15, 326 and 598, `GATE.md` line 20, `scripts/cluster/lifecycle/health.fish` line 28, the project `CLAUDE.md` line 19 ("permanently in test mode"), `docs/stack/DEFERRED.md` C-042. The Constitution's live-measurement bullet links `PERFORMANCE.md#where-the-live-measurements-can-run`, whose text still says live measurements wait; that is also 05-16's.

## Threat Flags

None. The plan changed documents only.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: docs/engineering-practices/CONSTITUTION.md, docs/engineering-practices/NONPROD.md, docs/engineering-practices/SECURITY.md, docs/rushmore/entity-router.md
- FOUND commits c4ac62c and 49e4f54 as ancestors of HEAD (`git merge-base --is-ancestor`, run next)
