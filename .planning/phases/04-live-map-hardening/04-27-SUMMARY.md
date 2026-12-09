---
phase: 04-live-map-hardening
plan: 27
subsystem: tooling
tags: [gate, kube-linter, conftest, check-scripts, header-notes]
status: complete
# Measured from the ledger at the plan's start (f9ce64a): one work commit; the docs commit holding the state files follows plan_head_after.
commits: 1
plan_head_before: f9ce64ac4f3fc4fff8f5b7dca30ee8102246c7d8
plan_head_after: 1c702eba316251c8882618049852c9a84fe8e092
actuals:
  tokens: 2400   # chars/4 over the files changed (two docstring additions of 23 lines, this SUMMARY)
  tasks: 1       # of 3: Tasks 1 and 2 are the approved-tool branch and did not run; Task 3 ran in part
  commits: 1
requires:
  - phase: 04-live-map-hardening (plan 36)
    provides: "the new-tool facts for kube-linter and conftest and the recorded answers Q4a 1 and Q4b 1"
  - phase: 04-live-map-hardening (plan 26)
    provides: "the header-note style and the swaps that left check_event_log_registry.py to this plan"
provides:
  - "a header note on check_workload_spec.py and on check_event_log_registry.py naming the tool considered, what it covers and leaves, and the recorded answer"
affects: [04-28, 04-35]
key-files:
  created: []
  modified:
    - scripts/checks/check_workload_spec.py
    - scripts/checks/check_event_log_registry.py
  deleted: []
key-decisions:
  - "The plan's \"not approved\" branch was taken: header notes only, no pin, no install, no mise.toml change"
  - "Every claim in the two notes is quoted from 04-36's SUMMARY; nothing was re-run or newly looked up"
---

# Phase 4 Plan 27: The workload and event-log checks keep their scripts Summary

Both scripts stay and now say in their header which tool was considered and what it leaves uncovered; no tool was installed or pinned and `mise.toml` is unchanged.

## Which branch, and why

**The "not approved" branch.** The plan says to do only Task 3 when 04-36's decision table holds no named approval (Q4 option 2, with the tool and its version) for either script. The table holds none: Q4a is 1 (keep `check_workload_spec.py`) and Q4b is 1 (keep `check_event_log_registry.py`), and 04-36 states "No tool is approved". The dispatch for this run repeats that and says no new tool is approved. So:

- **Task 1** (pin the approved tool, prove it on one overlay): not run. Nothing is approved, so nothing is pinned; its tracer proof has no tool to run.
- **Task 2** (move rules to the tool, delete or trim the scripts): not run, for the same reason.
- **Task 3**: the header notes were written. The Constitution and router edits it also names were not needed (below).

## Rows

| Candidate | Outcome | Basis |
|-----------|---------|-------|
| `check_workload_spec.py` | **kept**, header note (`1c702eb`) | Q4a answered 1. kube-linter v0.8.3 and the pinned Trivy 0.76.2 each cover part of the rules (04-36) |
| `check_event_log_registry.py` | **kept**, header note (`1c702eb`) | Q4b answered 1. conftest v0.71.1 and yq leave three rules (04-36) |

### The rules, one line each (Task 2's acceptance criterion)

All are **kept in the script**; no rule moved and none was lost, so no scratch render was needed (T-04-40 is met because nothing left the script). The rule numbers of the event-log script are 04-36's own table, not numbers in the script.

`check_workload_spec.py` (W1 to W7, from 04-36):

- W1 resources, requests and limits for cpu and memory on every container: kept in the script. Trivy already reports the four IDs for a container with no `resources` (04-36's run), and kube-linter's defaults would need a custom config.
- W2 probes on long-running workloads: kept in the script. kube-linter's probe checks are off by default; Trivy gave no ID for missing probes.
- W3 Strimzi `KafkaNodePool` and `Kafka` resources: kept in the script. No candidate covers it.
- W4 env credentials with a literal value: kept in the script. kube-linter's `env-var-secret` regex is narrower; Trivy gave no ID for a literal `DB_PASSWORD`.
- W5 a committed `Secret` with `data` or `stringData`: kept in the script. No candidate covers it; Trivy gave no ID.
- W6 a PEM header in a ConfigMap value: kept in the script. Trivy's `KSV-01010` fired on the PEM probe, but which part of that rule fired was not isolated (04-36).
- W7 exit 2 when the input holds no workload: kept in the script. No candidate covers it.

`check_event_log_registry.py` (rules 1 to 10, from 04-36's reading):

- 1 topic name pattern; 2 each `KafkaTopic` recorded in `contracts/event-log.json`; 3 recorded `created_in_phase` in {1, 3, 4}; 4 partitions, retention and timestamp type equal the record; 5 each recorded topic of a checked phase fully decided and created; 6 `auto.create.topics.enable` false; 10 `kind: List` flattening: kept in the script. 04-36 reads each as expressible in yq or Rego; no one was run.
- 7 the `"partitioner"` strings of `event_log.py` equal the record; 8 each subject names a schema file that exists; 9 exit 2 when the input holds no `KafkaTopic`: kept in the script. Neither yq nor conftest holds them (Python source, a file lookup, an empty-input exit).

### The empty-render guard

The plan's third truth, "the gate still fails when a render holds no workload or no KafkaTopic", is unchanged because `gate.fish` and both scripts' logic are untouched (the diff adds docstring lines only). I did not re-run a scratch empty render in this plan; 04-26 recorded the same guard for the `check_overlay` and `check_test_mode` renders, and this plan changed no code path.

## Proofs

- `fish scripts/checks/gate.fish --fast`: exit 0, `gate: fast passed`, 35 PASS lines, among them `PASS ruff`, `PASS mypy`, `PASS workload-operators`, `PASS workload-platform`, `PASS workload-services`, `PASS workload-nonprod-services` and `PASS event-log-registry` (`checked 4 topics`).
- The commit ran the pre-commit hook, which runs `gate.fish --fast`; it passed.
- `git diff --stat f9ce64a..HEAD`: two files, 23 insertions, no deletions; `git show --diff-filter=D` of the commit printed nothing.

## What `rushmore update` changed

Nothing, and it was not run. No gate step, tool pin or script name changed: the Constitution's Kustomize directory row (`check_workload_spec.py`, gate steps `workload-*`) and Event log contract row (`check_event_log_registry.py`, gate `event-log-registry`), and the same rows of `docs/rushmore/entity-router-polyglot.md`, name scripts that still exist and steps that still run. `rg` over the Constitution and the router for `kube-linter` exits 1 (no hit), so the Constitution does not claim a tool that was not adopted. Section 5's last paragraph requires a kept script's header to name what was tried, which this plan does; the Constitution needed no edit for it.

## Deviations from Plan

**1. [Process] Tasks 1 and 2 not executed.** They are the approved-tool branch; the plan's own preamble and the dispatch both route a run with no approval to Task 3 alone. This is the plan's stated branch, not a deviation from it, but the `tracer` task's gate (a proven tool before expansion) did not apply for the same reason.

**2. [Process] The Constitution and router files, listed in Task 3's files, were not edited.** No swap happened, so no row went stale (see above).

**3. [Honesty note in the headers] The user's answers are the orchestrator's.** Both notes say "recorded answer Q4a 1 / Q4b 1, which the orchestrator gave under the user's standing instruction, not the user's own reply", because 04-36's table states that provenance. The 04-26 notes say "user answer Q3" and "user answer Q7" for the same kind of answer; I did not change those.

## Not decided here (left open)

- **No tool is approved, and the answers are the orchestrator's, not the user's.** If the user wants kube-linter 0.8.3 for the resource, probe and env rules or conftest 0.71.1 for event-log rules 1 to 6 and 10, a reply naming Q4a 2 or Q4b 2 with the tool and version is needed, and this plan must be re-run from Task 1. 04-36 states what each would and would not take over: kube-linter would leave W3, W5, W6 and W7 in the script; conftest would leave rules 7 to 9.
- **Polaris** (named in the plan's objective) was not looked up in 04-36 and is not offered.

## Not checked

- The facts quoted in the two header notes are 04-36's trial and docs readings; they were not re-run or re-read at the source. kube-linter and conftest were never run in this repository: their coverage is from their docs.
- The yq reading of the event-log rules (rules 1 to 6 and 10 expressible in yq) was not run.
- No scratch render with a missing workload or a missing `KafkaTopic` was run in this plan.
- `gate.fish --full` was not run (the plan names `--fast`).

## Known Stubs

None.

## Threat Flags

None. T-04-39 (a tampered binary) and T-04-SC are met trivially: no tool, package or binary was installed or pinned. T-04-40 (a rule lost in a swap) is met because no rule left the scripts.

## Self-Check: PASSED

- FOUND: commit `1c702eb` (ancestor of HEAD; `git rev-list --count f9ce64a..HEAD` printed 1).
- `scripts/checks/check_workload_spec.py` and `scripts/checks/check_event_log_registry.py` exist and carry the new "Why this script stays" paragraph; `mise.toml` is unchanged (not in the diff).
