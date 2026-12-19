---
phase: quick-261219-p0z
plan: 01
subsystem: structure
tags: [gradle, ruff, sqlfluff, basedpyright, trivy, gitleaks, pnpm, uv]
status: complete
closed_after: "the orchestrator added shared/ to CLAUDE.md's router list, under the user's approval of shared/router.md"

requires:
  - quick-261219-mqp (the parallel gate in the same gate.fish)
provides:
  - "shared/configs/{java,python,typescript,supply-chain}/ and shared/libs/{event-log,observability,container-fixtures,schema-registry}/"
  - "shared/router.md"
affects: [build, gate, release, docs]

tech-stack:
  added: []
  patterns:
    - "Gradle is run from the root as shared/configs/java/gradlew -p shared/configs/java <tasks>"
    - "Every scanner gets its policy file by --config"
    - "ruff reads its file through extend, basedpyright through extends, sqlfluff by --config"

key-files:
  created:
    - shared/router.md
    - shared/configs/python/ruff.toml
    - shared/configs/python/.sqlfluff
    - shared/configs/python/pyrightconfig.json
  modified:
    - scripts/checks/gate.fish
    - scripts/cluster/deploy/publish.fish
    - pyproject.toml
    - shared/configs/java/settings.gradle.kts
    - services/console-server/Dockerfile
    - docs/engineering-practices/CONSTITUTION.md

key-decisions:
  - "Checkstyle's file is shared/configs/java/checkstyle.xml (the plan's choice)"
  - "CLAUDE.md was not edited: an agent brief cannot authorise a change to it"

requirements-completed: [P0Z-01, P0Z-02, P0Z-03, P0Z-04, P0Z-05, P0Z-06, P0Z-07, P0Z-08, P0Z-09, P0Z-10]

actuals:
  tokens: 34000
  tasks: 3
  commits: 5 # measured; 4 are this task's, 3234b1c is a commit made on main by someone else during the run

plan_head_before: 591e1878b248b8b94638d7da3fa08ed3fefcedc2
plan_head_after: 32126d6

duration: about 80 min
completed: 2026-12-19
---

# Quick task 261219-p0z: bundle shared/ and the root configs Summary

The Gradle build, the scanner policy files, the TypeScript config and the Python tool configs sit under `shared/configs/`, the four libraries under `shared/libs/`, and the gate, every image build and the nonprod page-load project pass; one planned line in `CLAUDE.md` is left for you.

## Left open (why the status is incomplete)

`CLAUDE.md` line 19 still lists the router folders as `scripts/`, `deploy/`, `docs/`. The plan says to add `shared/`. The executor did not edit it, because an instruction from an agent cannot authorise a change to `CLAUDE.md`. The line would read:

    Before adding a file under a folder that holds a `router.md` (`scripts/`, `deploy/`, `shared/`, `docs/`), place it by that file.

`shared/router.md` is already linked from the Constitution, Section 1.

## Commits

| Task | Commit | Subject |
| --- | --- | --- |
| 1 | `6c57b47` | refactor(java): move the Gradle build under shared/configs/java |
| 2 | `f55fe0d` | refactor(shared): move the libraries to shared/libs and the Python lint configs to shared/configs/python |
| 3 | `a78aed6` | refactor(shared): bundle the TypeScript and scanner configs under shared/configs |
| review fixes | `32126d6` | docs(shared): tighten the comments of the moved config files |

Each passed the pre-commit `gate: fast`. Nothing was pushed (`main` is ahead of `origin/main`).

## Proofs, before (591e187) and after

**Checkstyle.** `git diff -M` shows `R100 config/checkstyle/checkstyle.xml shared/configs/java/checkstyle.xml`. With `--rerun-tasks`, both `checkstyleMain` tasks ran and the build succeeded.

**Gradle wrapper.** Mode 100755 kept; `linguist-generated: true` on both scripts and the jar (the jar was not covered before).

**ruff.** `--show-settings` differs only in the two raw `extend_exclude` strings (`../../../services/...`), in `basename_matcher` lines, and in the order of the four per-file-ignore blocks. Compared as a set, the four blocks (absolute matcher, negated, rules) are identical. Rules, target version, line length and the other settings are identical. `--show-files`, with library paths mapped, differs by one added line, the new `shared/configs/python/ruff.toml` itself, which ruff's default `include` picks up.

**sqlfluff.** Probe of 25,800 bytes, same codes and counts before and after `--config`: CP01 700, LT09 100, LT12 1, RF05 100; no RF03, RF04, ST06, LT05, parse or templating error. With the excludes overridden on the old config, RF03 700, RF04 100 and ST06 100 appeared, so the probe does react to them. Without `--config`, a repository `.sql` file exits 2, "No dialect was specified". The probe itself then exits 0 with a skip warning, because the default 20,000-byte limit skips it first.

**basedpyright** (Zed's 1.40.2). Extra paths, search paths (with `.venv` site-packages) and the count, `1 error, 0 warnings, 0 notes`, are identical once the library paths are mapped. It loads `shared/configs/python/pyrightconfig.json`.

**Trivy.** `trivy config build/scan` exits 0 with the policy, and 1 with an empty ignore file, before and after; the failure lines of the second run are identical (74 failures over 10 renders). `trivy fs` skips the same paths, with `.gradle` now `shared/configs/java/.gradle`, plus `shared/configs/java/build`. All 7 `trivy` command lines in `scripts/` carry `--config`.

**gitleaks.** 109.66 MB scanned before, 112.93 MB after (`data/` alone is 5.8 GB), no leaks. Both command lines carry `--config`.

**OSV-Scanner.** The gate step passed over 4 lockfiles with `--config` at the new path, "No issues found".

**Lockfiles.** The `uv.lock` and `pnpm-lock.yaml` diffs change only lines naming a moved path. `uv lock --check` and `pnpm install --frozen-lockfile` pass.

**Sweeps.** The full old-path sweep finds 0 lines outside `.planning/`. None of the 12 root files is tracked. `shared/` holds `configs/`, `libs/`, `router.md`. `.github/`, `sgconfig.yml`, `skaffold.yaml`, `schemas/` and `project.toml` are unchanged since 591e187.

## Gate, images, remote scan, browser

| Check | Result |
| --- | --- |
| `gate.fish --full` | passed (ingest 313 + 40 integration, processor 129 + 36 integration, observability 4, feed 29, console 281, `gradle-check`) |
| `gate.fish --images` | passed (all images built and scanned) |
| `mise run nonprod:deploy` | passed, 368 s |
| `mise run browser:page-load` | 11 passed; `live-feed` was off and was not changed |
| `gate.fish --remote-images` | **failed** on upstream advisories, below |

No test failed and then passed on a rerun. The `rdkafka ... FAIL` lines in the full log are client log messages inside a suite that reported 36 passed. That suite took 29:57 here, with the deploy running beside it.

### Remote image findings (not fixed here)

The plan's test is whether a failing ID is listed in `.trivyignore.yaml`. Eight of the 16 IDs appear in the file, but each only in an entry narrowed to another image or binary, so no entry covers any failing finding. The policy is applied: the accepted findings of `fluent-bit` and of the two Flux images are suppressed in the same run.

| Image | IDs (each prefixed `CVE-2026-`) |
| --- | --- |
| `chrislusf/seaweedfs:4.57` | 124747, 97044, 97047, 97048, 97049, 97050, 97053 |
| `confluentinc/cp-schema-registry:8.4.1` | 107494, 124709, 124851, 136270, 137992, 82049, 97044, 97047, 97048, 97049, 97050, 97053 |
| `flipt:v2.14.2` | 124747, 38754, 97044, 97047, 97048, 97049, 97050, 97053 |
| `fluent-bit:5.2.1` | 136270 |
| `traefik:v3.8.2` | 124747, 97044, 97047 |
| `node-exporter:v1.13.1` | 97044, 97047, 97048, 97049, 97050, 97053 |
| `prometheus:v3.17.0-rc.0` | 97044, 97047, 97048, 97049, 97050, 97053 |
| `strimzi/kafka:1.3.1-kafka-4.3.2` | 107494, 116591, 124709, 124851, 136270, 137992, 143951, 82049, 97044, 97047, 97048, 97049, 97050, 97053 |
| `strimzi/operator:1.3.1` | 107494, 124709, 124851, 136270, 137992, 143951, 82049 |

The scheduled `supply-chain` run of 2026-12-14 also failed; its log was not read.

## Reviews

Both were done by the executor, which wrote the diff: no subagent tool was available. The project asks for a reviewer that did not write the code, so that independent pass has not happened.

**rushmore review** (`591e187..HEAD`, preset and project preferences): no BLOCKER or ERROR. Judged EP-03, 04, 07, 08, 10, 12, 17 and placement; the other rules had no touched scope. WARNINGs:

1. Constitution Section 6 says nothing is named `lib`, `utils`, `common` or `helpers`. `shared/libs/` is a folder named for its kind. It is the approved layout; the Section 1 words "never for its kind" were replaced by a pointer to the router.
2. Nothing wired stops a new `trivy` or `gitleaks` call without `--config`, and such a `trivy` call exits 0 on findings. Only this task's grep holds it.
3. EP-10: the gitleaks policy path is written twice in `check_secrets`, and the Trivy path in both `gate.fish` and `publish.fish`.

**review-comments** (diff scope): 10 units graded, 8 keep, 2 rewrite, both applied in `32126d6`. The scan stops on `.sqlfluff` (no rule for that file), so it ran in a scratch clone without it. The comments of that file and of the TOML and fish files were graded by hand, with two more rewrites applied.

**rushmore update:** changed the router list, the `shared/` bullet, the Section 4 gitleaks command and policy bullet, and one How to Maintain line; the outline check reports 0 findings. The bullets were not put to you one by one.

## Deviations from Plan

1. **[Rule 3] `uv lock` refused the moved workspace** ("Distribution not found" at the old path). The three member paths were renamed in `uv.lock`, after which `uv lock` and `--check` passed. Commit `f55fe0d`.
2. **[Rule 1] Three lines passed 100 characters** with the longer paths. Rewrapped; `containers.py` got a `script` variable. Commit `f55fe0d`.
3. **[Instruction] `CLAUDE.md` not edited** (see "Left open").
4. The path renames across many files were made with `sed`, the rest with `Edit`.
5. The first commit of the review fixes was refused by `no-ignored-source`, because of the scratch clone under `build/p0z/`. The clone was trashed and the commit passed.

`ENGINEERING_PREFERENCES.md` (EP-01 scope) now names the moved library folder; no confirmation by you is claimed there.

## Not verified

- Whether Zed's Java language server still imports the build from the repository root. The root's ignored `.project` and `.settings/` were made for the old root and are still there.
- `publish.fish` runs only in CI, so its `trivy --config` call was checked by `fish -n` and grep only.
- No CI run: nothing was pushed.

## Self-Check: PASSED

Commits `6c57b47`, `f55fe0d`, `a78aed6`, `32126d6` are ancestors of HEAD; the four created files exist.
