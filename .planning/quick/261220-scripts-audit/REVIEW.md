---
phase: quick-261220-scripts-audit
reviewed: 2026-12-20T16:54:56Z
depth: standard
diff: f36b4dd..d503b40f (.planning/ excluded)
files_reviewed: 36
files_reviewed_list:
  - .github/workflows/gate.yml
  - README.md
  - deploy/base/seaweedfs/deployment.yaml
  - deploy/overlays/prod/2-platform/kustomization.yaml
  - deploy/overlays/prod/3-jobs/kustomization.yaml
  - docs/architecture/HIGH-LEVEL-ARCHITECTURE.md
  - docs/engineering-practices/CONSTITUTION.md
  - docs/engineering-practices/GATE.md
  - docs/engineering-practices/PERFORMANCE.md
  - docs/engineering-practices/SECURITY.md
  - docs/rushmore/discrepancy-report.md
  - docs/spikes/C-015-ingest-libraries.md
  - docs/stack/SPIKES.md
  - mise.toml
  - scripts/checks/check_schema_compat.fish
  - scripts/checks/gate.fish
  - scripts/checks/schema-compat.compose.yaml
  - scripts/cluster/cluster.fish
  - scripts/cluster/command_line.fish
  - scripts/cluster/deploy/stages.fish
  - scripts/cluster/inspect/readings.fish
  - scripts/cluster/lifecycle/deploy.fish
  - scripts/cluster/lifecycle/health.fish
  - scripts/cluster/lifecycle/prod_bootstrap.fish
  - scripts/cluster/lifecycle/run.fish
  - scripts/cluster/lifecycle/state.fish
  - scripts/cluster/lifecycle/tunnel.fish
  - scripts/cluster/lifecycle/upkeep.fish
  - scripts/cluster/prod.fish
  - scripts/feed/publish_scenario.py
  - scripts/feed/sample_hfp.py
  - scripts/feed/scenarios/burst-with-duplicates.json
  - scripts/router.md
  - services/hfp-feed-ingest/src/hfp_feed_ingest/tests/integration/test_schema_registry_integration.py
  - shared/libs/container-fixtures/python/src/transit_testing/containers.py
  - skaffold.yaml
findings:
  critical: 0
  warning: 8
  info: 4
  total: 12
  necessity: 1
status: issues_found
---

# Quick 261220: Code Review Report

## Summary

No blocker found. CI selection, lock handling and the publish path hold up. The fail-open cases are in two
commands a person runs (`nonprod:stream`, `nonprod:close`). The moved schema check is as strong as the old
one, but one of its two new cases cannot fail on what its name claims.

Checked by running:

- CI shards, pytest collect-only with the lists read from `gate.yml`: 3 + 8 + 24 = 35, the union equals the
  suite, no overlap.
- `kustomize build` at `f36b4dd` and `d503b40f`: all six prod stages identical; nonprod `2-platform` differs.
- `hadolint` with no file exits 1. `actionlint` with no workflow exits 3.
- `cluster_stream` against a local server that sends headers and no event: status 0.
- `systemctl --user is-active` with no user bus: status 1, nothing on stdout.
- `fish -n` over `scripts/cluster/` and `gate.fish`: clean. The new test module collects 2 cases.

`publish.fish`: nothing it sources or calls changed (`trivy_policy.fish` and `build_images.fish` are
untouched, `skaffold.yaml` changed in a comment, its prod renders are identical).

Not run: any container test, mutation, randomized order, the gate, any cluster command, CI. The code fixes
suggested below are untried.

## Warnings

### WR-01: `nonprod:stream` now passes when no event arrives

**File:** `scripts/cluster/inspect/readings.fish:27-30`
**Issue:** The status is now "curl was ended by `--max-time`" (28). A console that answers 200 and sends
nothing exits 0; before, it exited 1. Reproduced. A refused connection now exits 1 with no message, and
the `events received` line is gone. `DONE-run.md` does not mention the change. `cut` also block-buffers
when stdout is not a terminal, so piped output is no longer live.
**Fix:**

```fish
set -l events 0
curl -sN --max-time $seconds $cluster_stream_url | while read -l line
    string sub --length 300 -- $line
    string match -qr '^event:' -- $line; and set events (math $events + 1)
end
test $events -gt 0
```

### WR-02: The new compatibility case cannot fail on compatibility

**File:** `services/hfp-feed-ingest/src/hfp_feed_ingest/tests/integration/test_schema_registry_integration.py:20-23`;
`shared/libs/schema-registry/python/schema_registry.py:218-219`
**Issue:** The fixture runs `register-all`, which makes the working-tree schema the latest version.
`check-compat` then compares that schema with `versions/latest`, which is itself. Only the mode half of the
case can fail. The real refusal of a breaking schema is the fixture's `register-all`, and it depends on
`seed_baseline` at line 219. Delete those two lines and both cases stay green while every breaking change
passes. The old `schema-compat` step had the same blind spot, so this is not a regression.
**Fix:** Add one negative case: a temporary git repository with its own event-log record (distinct subject
names), a schema committed and then broken in the working tree, and `register-all --repo-root` on it must
fail. Rename the existing case to what it can see, for example
`test_every_subject_has_its_recorded_compatibility_mode`.

### WR-03: `close` reports success while the flag forward is still running

**File:** `scripts/cluster/lifecycle/tunnel.fish:98-101`
**Issue:** `is-active -q ...; or return 0` reads every non-zero status as "not running". With no user bus
(`XDG_RUNTIME_DIR` unset: cron, `env -i`, some SSH shells) `systemctl` also returns 1, so `close` exits 0
and stops nothing. The replaced PID-file code did not need the bus.
**Fix:**

```fish
set -l state (systemctl --user is-active $cluster_flag_unit)
switch "$state"
    case inactive failed unknown
        return 0
    case ''
        return 1
end
systemctl --user stop $cluster_flag_unit
```

### WR-04: A verification step asks for output the stream command no longer prints

**File:** `docs/engineering-practices/TESTING.md:59`
**Issue:** It says to read the first event of `nonprod:stream 15` as `vehicle-backlog` "with its size,
vehicle count and point count". The size came from the `... [N characters]` suffix, which is gone; `cut`
now truncates with no mark. (The old function did not print the two counts either.)
**Fix:** Drop the size and counts from the sentence, or name where they are read.

### WR-05: The OSV-Scanner policy still describes the removed lockfile list

**File:** `shared/configs/supply-chain/osv-scanner.toml:1-3`
**Issue:** "the gate takes every tracked lockfile of a known ecosystem". The gate now runs `-r .`, which
takes what git does not ignore, so an untracked lockfile is scanned and a force-added ignored one is not.
**Fix:** "Which lockfiles are scanned is not listed here: `osv-scanner -r .` finds every one git does not
ignore."

### WR-06: Already-defended-elsewhere: the actionlint guard, justified by a false comment

**File:** `scripts/checks/gate.fish:129-137`
**Category:** necessity
**Issue:** The comment says actionlint "exits 0 when there is none". With the pinned 1.7.12 it exits 3,
both with no `.github` ("no project was found") and with an empty workflows folder ("no YAML file was
found"). The guard therefore protects against nothing, and `DONE-checks.md` kept it as a fail-closed guard.
**Fix:** Delete `lint_workflows` and use `step actionlint actionlint`.

### WR-07: The registry test sits in the ingest, not with the unit it tests

**File:** `services/hfp-feed-ingest/src/hfp_feed_ingest/tests/integration/test_schema_registry_integration.py:1`
**Issue:** S1, Constitution Section 2: a Python `tests/` folder sits in the package of the module under
test, and a service's integration tests are the service's own. This one covers
`shared/libs/schema-registry`, for every service's subjects. A change to the script or to the processor's
clean-topic schema is now checked by an ingest test. `DONE-checks.md` records the reason (the fixtures).
**Fix:** Accept it in writing, or move it under `shared/libs/schema-registry/python/tests/integration/`
with its own `conftest.py` and a gate step.

### WR-08: X-04, the registry command is a string literal at each use site

**File:** `shared/libs/container-fixtures/python/src/transit_testing/containers.py:86,191`; the test file,
lines 12, 15, 21
**Issue:** `command: str` takes a closed set. `schema_registry.py` already has `Command(StrEnum)`, and the
diff adds a second spelling of its members.
**Fix:** A `StrEnum` beside `run_schema_registry` (the script is run by path, so importing its enum is
awkward), and type the parameter with it.

## Info

### IN-01: A spike record still speaks of the deleted script in the present tense

**File:** `docs/spikes/C-015-ingest-libraries.md:63`
**Issue:** "`scripts/sample_hfp.py` pins `paho-mqtt==2.1.0`". Line 10 has the pointer, this line does not.
**Fix:** "pinned". The table rows of `discrepancy-report.md:10-11` are covered by the note at line 16.

### IN-02: A missing tool is now found after the run has begun

**File:** `scripts/cluster/lifecycle/deploy.fish` (stage 1), `scripts/cluster/lifecycle/prod_bootstrap.fish`
(stage 1), `scripts/cluster/command_line.fish`
**Issue:** `DONE-run.md` says a shell without mise's tools stops at "yq not found". This machine has `yq`
in `~/.local/bin`, so there the run passes `state.fish` and can reach the server before `kubectl` or
`skaffold` is missed. `mise run` is unaffected.
**Fix:** None needed if the mise tasks are the only way in; correct the record.

### IN-03: `status` exit codes differ from the entry point's header

**File:** `scripts/cluster/inspect/readings.fish:8-10`, `scripts/cluster/cluster.fish:16-19`
**Issue:** A cluster with no pods now exits 0 (before: 1, "the cluster lists no pods"), and a timeout
exits 124 where the header says "otherwise 0 or 1". Read from the code, not run.
**Fix:** Say so in the header, or end with `; or return 1`.

### IN-04: Comments that copy a count or a value (review-comments rule 7)

**File:** `.github/workflows/gate.yml:39-40`, `scripts/cluster/inspect/readings.fish:26`
**Issue:** "the three shards" and "cut at 300 bytes" repeat what the code below holds.
**Fix:** "so that the shards take about the same time"; "each line cut short".

## Rushmore review

Rules: the preset (`EP-01` to `EP-17`), the project's `X-01` to `X-08` and overrides, and Constitution
Sections 1 and 2. Findings: `X-04` (WR-08), placement S1 (WR-07), `EP-03` in spirit (WR-06). No cohesion
finding: `hold_cluster_lock` sits beside `run_holding_cluster_lock`, `run_schema_registry` beside the fixture
that uses it. No new import points against the layering. `code-inventory` listed 11 new names, all in the
two Python files; fish and YAML have no name rules and were read by hand. Not judged, no file in scope:
`X-05`, Java and TypeScript rules, `EP-14`, `EP-15`, `EP-16`. Mechanical checks were not seen.

## review-comments (diff against f36b4dd)

The script enumerated 11 units in the 8 files it parses, all graded and recorded: 10 keep, 1 rewrite
(`gate.yml:39`, IN-04). It has no fish or TOML parser, so those comments were graded by eye: one rewrite
(`readings.fish:26`, IN-04), one false (`gate.fish:129`, WR-06). That hand pass is not a counted
enumeration.

## review-tests

Depth: Full requested, reading only (container runs and mutation were barred).
Mode: Tagged, `docs/stack/CONVENTIONS.md`.
Calibration read: none of the golden fixtures; the three rulebooks and the parsimony examples.

| Rule | Verdict | Detail |
| --- | --- | --- |
| 1. Black-box | PASS | Output and exit status only |
| 2. Negative ratio | FAIL | No case registers a breaking schema or a wrong mode (WR-02); none before either |
| 3. Boundary values | FAIL | No compatible/incompatible boundary case |
| 4. Mutation | NOT APPLICABLE | No production function changed; the changed helper `run_schema_registry` was not mutated |
| 5. Assertion depth | PARTIAL | Lines 13 and 23: non-empty and an `ok ` prefix; no literal set of subjects, so a dropped subject passes |
| 6. Independence | PASS | By reading; no randomized run |
| 7. Oracle provenance | PASS | A literal, and two answers of the system compared |

Parsimony (`^\s*def test_`, `parsimony.py` exit 0, judged by reading): B=1 M=1.

```text
M  test_schema_registry_integration.py:20
  survives:     remove the /compatibility request from check_subject
  why it holds: check-compat still prints ok for every subject whose mode matches
  guard:        no
```

Simulation suite: not applicable (real registry). Parametrisable groups: none.
Corrective rule: one behaviour test per case, shape pinned once per document.

| Cost rule | Verdict | Detail |
| --- | --- | --- |
| C1 | FAIL | `containers.py:92` starts a Python process per call; negligible, no change suggested |
| C2 | PASS | Module scope |
| C3 | PASS | No fixed wait |
| C4, C5 | NOT APPLICABLE | |

The module also starts its own Kafka and registry, and needs the `mosquitto:dev` image it never uses,
because `container_network` requires it.

---

_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## After the review (2026-12-20)

- **Fixed:** WR-01, WR-02, WR-03, WR-04, WR-05, WR-06, WR-08, IN-01, IN-04; IN-03 in part (`status` exits 1
  when kubectl fails or times out; a cluster with no pods still exits 0).
- **Left:** WR-07, the registry test stays in the ingest, whose fixtures it needs; a move adds a `conftest.py`
  and a gate step. IN-02, no change: the mise tasks are the way in.
- **Checked:** `cluster_stream` against a local server (an event: 0; no event: 1; refused: 1);
  `flag_forward_close` on a probe unit (not running: 0; running: 0, then inactive; no user bus: 1). The new
  refusal case fails with the baseline seeding removed and passes with it. `gate:fast` passed, the ingest's
  integration suite 43 passed, the processor's newer-schema case 1 passed.
- **Not run:** `gate --full` after these fixes, `nonprod:stream` and `nonprod:close` against the cluster, CI.
