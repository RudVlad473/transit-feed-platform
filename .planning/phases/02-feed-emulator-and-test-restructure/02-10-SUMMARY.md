---
phase: 02-feed-emulator-and-test-restructure
plan: 10
subsystem: infra
tags: [ci, schema-registry, kafka, docker-compose, trivy, github-actions, gate]
status: complete
completed: 2026-12-04
requires:
  - phase: 02-09
    provides: "gate --full builds mosquitto:dev and runs the ingest's integration tests"
provides:
  - "scripts/checks/check_schema_compat.fish: the schema compatibility check on a throwaway Kafka and registry"
  - "scripts/checks/schema-compat.compose.yaml"
  - "gate --full step schema-compat; gate mode --images"
  - "gate.yml: pull-request schema baseline, --full, then --images"
affects: [02-11, 02-15]
tech-stack:
  added: []
  patterns:
    - "A throwaway compose project per run, with a unique name and a Docker-chosen port on 127.0.0.1"
key-files:
  created:
    - scripts/checks/check_schema_compat.fish
    - scripts/checks/schema-compat.compose.yaml
  modified:
    - scripts/checks/gate.fish
    - .github/workflows/gate.yml
    - .planning/phases/02-feed-emulator-and-test-restructure/deferred-items.md
key-decisions:
  - "The registry's healthcheck opens /subjects with bash's /dev/tcp, because the image has no curl or wget"
  - "gate.yml's timeout is 60 minutes (warm local --full 490 s plus --images 235 s; a cold runner is unmeasured)"
  - "Open: the schema check compares nothing on a push run, only on a pull request"
requirements-completed: [VER-13]
actuals:
  tokens: 2679
  tasks: 2
  commits: 3
commits: 3
plan_head_before: c889ad30727b0cf2f204122bd1051f88d82186f2
plan_head_after: a77425a610cd6c419d90772fc034aef4420bd6d4
coverage:
  - id: D1
    description: "The check registers every phase 1 subject twice, gets the same ids and passes check-compat on a real registry, leaving no container"
    requirement: "VER-13"
    verification:
      - kind: integration
        ref: "fish scripts/checks/check_schema_compat.fish"
        status: pass
    human_judgment: false
  - id: D2
    description: "A required field without a default makes the check exit 1"
    verification:
      - kind: manual_procedural
        ref: "breaking_probe field added to schemas/VehiclePosition.avsc, check run, file restored"
        status: pass
    human_judgment: false
  - id: D3
    description: "gate --images builds the four images and hands each to trivy"
    verification:
      - kind: other
        ref: "fish scripts/checks/gate.fish --images"
        status: pass
    human_judgment: true
    rationale: "The step passes, but trivy reports no OS or package results for console-client:dev"
  - id: D4
    description: "gate.yml performs both duties on push and pull request"
    verification:
      - kind: other
        ref: "actionlint .github/workflows/gate.yml"
        status: pass
    human_judgment: true
    rationale: "No workflow run on GitHub: nothing was pushed"
duration: 31min
---

# Phase 2 Plan 10: the thin-path workflow's two CI duties move to the main gate

The schema compatibility check and the per-push image build and scan now have a home in the main
gate and its workflow, so plan 02-11 can delete the thin-path workflow. About 31 min from
2026-12-04T13:46:15Z, 2 tasks.

## Commits

| Task | Commit | What |
|---|---|---|
| 1 | `4776db4` | compose file, check script, `schema-compat` step in `--full` |
| 2 | `a77425a` | `--images` mode, baseline step and both gate calls in `gate.yml` |

`commits: 3` is the measured count since the plan's base. One of the three, `2a13845` (a
`CLAUDE.md` line removed), was committed by someone else while this plan ran; it touches no path of
this plan.

## Evidence

- Clean tree: exit 0 in 25 s. Both phase 1 subjects registered twice under id 1, both `ok`.
- Breaking schema (a required field `breaking_probe` with no default): exit 1, repeated on the
  committed script.
  - `FAIL schema-compat: register-all failed; the reason is above`
  - above it: `answered 409: {"error_code":40901,"message":"Schema being registered is incompatible
    with an earlier schema for subject \"hfp.vehicle-position.v1-value\", details:
    [{errorType:\"READER_FIELD_MISSING_DEFAULT_VALUE\", ...`
- The break is caught by `register-all`, which the registry refuses, as in the old harness. After a
  successful `register-all`, `check-compat` compares the schema with itself, so what it adds is the
  per-subject mode.
- Other paths: Docker daemon unreachable, exit 2; containers not healthy, exit 2 (the first run,
  below); `SCHEMA_BASELINE_REF=no-such-ref`, exit 1, which shows the variable passes through; INT
  during startup, the containers were removed and the script reported the result as not counting.
- No `schema-compat` container or network was left after any run; the dangling volume count was 137
  before and after a clean run.
- `gate.fish --full` exit 0 in 490 s, `schema-compat` among the steps. `gate.fish --images` exit 0
  in 235 s with `PASS trivy-images` and four scan reports. `gate.fish --fast` exit 0 before each
  commit. `check_image_digests.py`: 55 references. `actionlint` clean after the last workflow edit.
- The baseline step's `run` block, read from the YAML and executed locally: `BASE_REF=main` exit 0
  with the merge base written; an unknown ref exit 128 with nothing written.

No test file was added, as the plan directs: the script only drives Docker and the registry, and its
proof is the runs above. The Constitution's check-script row asks for a `test_check_<what>.py`;
`check_schema_regen.fish` has none either.

## Deviations from Plan

**1. [Rule 2 - Missing critical] The baseline step was not copied word for word.**
- Found during: Task 2.
- Issue: the old step ran `git merge-base` inside `echo`. A failing merge-base would still write an
  empty `SCHEMA_BASELINE_REF`, the script would fall back to `HEAD`, and the check would pass
  without comparing anything.
- Fix: the merge base is assigned to a variable first, so the step fails. The base ref still comes
  through `env` (T-02-31).
- Commit `a77425a`.

**2. [Rule 1 - Bug] First healthcheck of the registry used curl, which the image does not have.**
- Found during: Task 1, first run: exit 2 after 163 s, containers removed.
- Fix: a bash `/dev/tcp` request that wants a 200 from `/subjects`.
- Commit `4776db4`.

## Open for the user

- **A push run compares nothing.** The baseline is the merge base only on a pull request; on a push
  it is `HEAD`. With a baseline commit that already held the breaking field, the check exited 0. Work
  in this repository is committed to `main` directly, so this is the likelier path. In
  `deferred-items.md`.
- **`console-client:dev` is not really scanned:** trivy found no OS and no packages in it. Predates
  this plan. In `deferred-items.md`.

## Not verified

- No workflow run on GitHub: nothing was pushed. Unchecked there: the runner's own fish and Docker
  Compose versions, image pulls, and the duration on a cold runner.
- The branch where the two `register-all` runs answer different ids was not forced.
- `gate.fish --e2e`, `--scan` and `--remote-images` were not run.
- The compose images are not in the remote image scan, which reads the rendered overlays only.
  Both digests were already in the repository (T-02-SC); no package or image was added.
- No `/rushmore review`, `/review-tests` or `/review-comments` was run by this executor.

## Left for later

- `CONSTITUTION.md` Section 5 still says five modes and does not name `--images` or `schema-compat`:
  plans 02-11 and 02-15 edit it. Plan 02-15's word list has `gate.fish --images` but not
  `schema-compat`.
- `thin-path-e2e.yml` stays until plan 02-11.
- VER-13 stays Pending in `REQUIREMENTS.md`, although the frontmatter copies it from the plan:
  `requirements.ready-ids` reports it blocked by a sibling plan with no SUMMARY yet.

## Known Stubs

None.

## Self-Check: PASSED

Both created files and this SUMMARY exist; `4776db4` and `a77425a` are ancestors of HEAD.

## Rushmore review warnings (open)

From `/rushmore review` over the phase diff (2026-12-04); not fixed. Line numbers are as reviewed.

- EP-10: the Kafka and registry image references with digests are written again in `scripts/checks/schema-compat.compose.yaml:5` (and its registry image, 02-10), `services/hfp-feed-ingest/src/hfp_feed_ingest/tests/conftest.py:110,155` (02-09) and `services/console-server/src/test/java/dev/transitfeed/console/adapters/kafka/VehiclePositionConsumerIT.java:233,239` (02-03); no equality check was seen.
