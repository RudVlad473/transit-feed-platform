---
phase: 04-live-map-hardening
plan: 28
subsystem: tooling
tags: [schema-registry, gradle-plugin, check-scripts, header-notes]
status: complete
# Measured from the ledger at the plan's start (8cda1b5): one work commit; the docs commit holding the state files follows plan_head_after.
commits: 1
plan_head_before: 8cda1b5e9083408f3a2ec16fe856c7add202ac49
plan_head_after: e9a1628572b5e039d0887fef9110d744c13ef2af
actuals:
  tokens: 2100   # chars/4 over the files changed (three header notes of 33 lines, this SUMMARY)
  tasks: 1       # of 3: Tasks 1 and 2 are the approved-plugin branch and did not run; Task 3 ran in part
  commits: 1
requires:
  - phase: 04-live-map-hardening (plan 36)
    provides: "the plugin's facts and the recorded answer Q4c 1"
  - phase: 04-live-map-hardening (plan 27)
    provides: "the header-note style"
provides:
  - "a header note on manage_schema_registry.py, registry_subjects.fish and check_schema_compat.fish naming the Gradle plugin considered, what it covers and leaves, and the recorded answer"
affects: [04-35]
key-files:
  created: []
  modified:
    - scripts/cluster/deploy/manage_schema_registry.py
    - scripts/cluster/deploy/registry_subjects.fish
    - scripts/checks/check_schema_compat.fish
  deleted: []
key-decisions:
  - "The plan's \"not approved\" branch was taken: header notes only, no plugin, no Gradle or mise.toml change"
  - "Every fact in the three notes is quoted from 04-36's SUMMARY; nothing was re-run or newly looked up"
---

# Phase 4 Plan 28: The registry scripts keep their place Summary

The three registry scripts stay, and each header now names the Schema Registry Gradle plugin 2.7.0, what it would and would not take over, and the recorded answer. No plugin was added, `settings.gradle.kts` and `mise.toml` are unchanged, and nothing was deleted.

## Which branch, and why

**The "not approved" branch.** The plan says to do only Task 3's header notes when 04-36's decision table holds no named approval of the plugin (Q4 option 2 with its version). The table holds none: Q4c is 1 (keep the scripts), and 04-36 states "No tool is approved". The dispatch for this run repeats that. So:

- **Task 1** (the tracer: the plugin registers on a throwaway registry): not run. Nothing is approved, so there is no plugin to add, pin or run, and the tracer feedback gate did not apply.
- **Task 2** (the deploy and gate use the plugin, scripts deleted): not run, for the same reason. No `deploy` to nonprod happened.
- **Task 3**: the header notes were written. Its Constitution and router edits belong to the approved branch and were not needed (below).

## Rows

| Candidate | Outcome | Basis |
|-----------|---------|-------|
| `manage_schema_registry.py` (307 lines) | **kept**, header note (`e9a1628`) | Q4c answered 1; the plugin would replace only its HTTP calls |
| `registry_subjects.fish` (44 lines) | **kept**, header note (`e9a1628`) | the port-forward and the 500 "leader is unknown" retry are not part of the plugin |
| `check_schema_compat.fish` (83 lines) | **kept**, header note (`e9a1628`) | the README does not mention seeding at a git ref; no plugin task reads a mode back |

### The header notes, as written

All facts are 04-36's readings (the plugin's README on the default branch, not at 2.7.0, not run).

- `manage_schema_registry.py`: the plugin registers a schema file from a local path, sets a compatibility level and tests local schemas against the registry's stored ones. It does not cover the subject list from `contracts/event-log.json`, the read-back that each subject's own mode equals the record, or seeding an empty registry at a git ref (`SCHEMA_BASELINE_REF`). It is on the Gradle Plugin Portal with `.md5` and `.sha1` and no signature, and the repository locks dependencies without Gradle dependency verification.
- `registry_subjects.fish`: the port-forward and the retry on the 500 are outside the plugin, and the deploy's registration would start a JVM.
- `check_schema_compat.fish`: no baseline at a git ref, no mode read-back, and the throwaway compose Kafka and registry are outside the plugin.

Each note carries the provenance 04-27 used: "recorded answer Q4c 1, which the orchestrator gave under the user's standing instruction, not the user's own reply".

### The baseline check (T-04-41) and the plugin pin (T-04-42)

Both are met trivially: no script was deleted and no plugin entered the build, so the baseline check against `SCHEMA_BASELINE_REF` is unchanged. No scratch incompatible schema was run, because no code path changed.

## Proofs

- `fish scripts/checks/gate.fish --fast`: exit 0, `gate: fast passed`, 35 PASS lines including `PASS ruff`, `PASS mypy` and `PASS trivy-config`.
- The first gate run failed `ruff` (W505 and E501) on one docstring line of mine, 107 characters against the limit of 100 in `manage_schema_registry.py:39`; I reflowed the paragraph and the second run passed. That is the only fix.
- `fish -n` on both fish files exits 0 and `ast.parse` of the Python file succeeds.
- The commit ran the pre-commit hook (`gate.fish --fast`); it passed.
- `git rev-list --count 8cda1b5..HEAD` printed 1 after the commit; `git show --diff-filter=D` of it printed nothing; `git diff --stat`: three files, 33 insertions, no deletions.

## What `rushmore update` changed

Nothing, and it was not run. No gate step, tool pin or script name changed, so no row of the Constitution or `docs/rushmore/entity-router-polyglot.md` names a deleted file. Section 5's paragraph requires a kept script's header to name what was tried, which this plan does. The Constitution and router files, listed in Task 3's files, were not edited.

## Deviations from Plan

**1. [Process] Tasks 1 and 2 not executed.** They are the approved-plugin branch; the plan's own preamble and the dispatch route a run with no approval to Task 3 alone. This is the plan's stated branch, not a deviation from it.

**2. [Process] The Constitution and router files were not edited.** No swap happened, so no row went stale.

**3. [Rule 1 - lint] One docstring line over the ruff limit** (see Proofs), fixed in the same commit.

## Not decided here (left open)

- **No plugin is approved, and the answers are the orchestrator's, not the user's.** If the user wants the plugin, a reply naming Q4c 2 with `com.github.imflog.kafka-schema-registry-gradle-plugin` 2.7.0 is needed, and this plan must be re-run from Task 1. 04-36 states what it would not take over: the subject list from the contract, the mode read-back, the baseline at a git ref, the port-forward retry and the throwaway compose.
- An approval would also mean deciding on Gradle dependency verification (the portal publishes no signature or `.sha256`) and on a second use of the Confluent Maven repository, per 04-36.

## Not checked

- The facts in the three notes are 04-36's readings; they were not re-read at the source. The plugin was never run in this repository, and its README was read on the default branch, not at 2.7.0.
- No scratch incompatible schema or double registration was run; no code path changed.
- `gate.fish --full` was not run (the plan names `--fast`). The nonprod cluster was not deployed.

## Known Stubs

None.

## Threat Flags

None. T-04-41, T-04-42 and T-04-SC are met trivially: no plugin, package or binary was installed or pinned, and no script was deleted.

## Self-Check: PASSED

- FOUND: commit `e9a1628` (ancestor of HEAD; `git rev-list --count 8cda1b5..HEAD` printed 1).
- The three scripts exist and each carries one "Why this" note; `git diff --name-only 8cda1b5..HEAD` lists only those three files, so `settings.gradle.kts`, `mise.toml` and the Constitution are unchanged.
