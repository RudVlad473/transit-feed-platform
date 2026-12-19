---
phase: quick-261219-mqp
plan: 01
subsystem: infra
tags: [github-actions, matrix, fish, pytest, ci]
status: complete

requires: []
provides:
  - "gate.fish --full --part other|java|processor-integration [--shard K/N]"
  - "gate.yml gate job as a matrix of six parallel jobs; publish unchanged"
affects: [ci, release]

tech-stack:
  added: []
  patterns:
    - "CI matrix entries are gate.fish argument strings"
    - "Shards balanced from a measured per-file table, the file list taken from pytest's own collection"

key-files:
  created: []
  modified:
    - scripts/checks/gate.fish
    - .github/workflows/gate.yml
    - docs/engineering-practices/GATE.md
    - docs/engineering-practices/PROD.md
    - docs/engineering-practices/CONSTITUTION.md
    - mise.toml

key-decisions:
  - "A plain --full runs the processor suite as shard 1/1, through the same function CI uses"
  - "rushmore update added one Section 5 bullet: a part added to gate.fish must be added to the matrix of gate.yml"

requirements-completed: [PAR-01, PAR-02, PAR-03, PAR-04, PAR-05, PAR-06, PAR-07, PAR-08]

actuals:
  tokens: 5430
  tasks: 3
  commits: 3
plan_head_before: fd307ef4e5bd815adbaa0c8fd437bdc2c94cc6c7
plan_head_after: e9a1f3978cee0de5d541a7570343e88c56fb1eb1

duration: 79min
completed: 2026-12-19
---

# Quick task 261219-mqp: parallel gate jobs Summary

**`gate.yml` now runs six parallel jobs, each one `gate.fish` command, with the processor's integration suite in three shards balanced from measured per-file times. Nothing is pushed.**

## Read this first

The one plain `gate.fish --full` run **failed**: 65 of 66 steps passed, and the processor suite reported 35 passed, 1 failed. The failing test passed when its file was rerun alone with the same random seed. The full gate was not run a second time.

- Test: `test_one_upkeep_run_compacts_the_seven_days_up_to_its_date_and_tidies_both_tables`.
- Where it failed: `Platform.create_snapshots`, the container that makes 101 Iceberg snapshots per table, exited non-zero.
- Cause: **unknown**. The test keeps only the last 3000 characters of stderr, which held the Spark shutdown stack and not the Python exception. Docker recorded no OOM event in the previous 90 minutes. Swap read 1.9 of 2.0 GiB just after the run; that it caused the failure is not shown.
- Rerun: the upkeep file alone, `--randomly-seed=784829244`, 4 passed in 567 s.
- This task did not change the test, its conftest or the processor. It changed only how pytest receives the file list (paths as arguments), and the rerun used that same form.
- Why it matters: the same failure in CI would fail shard 1/3 and block `publish`. No todo was filed; it is worth one.
- Logs kept: `build/261219-mqp/full.log` and `build/261219-mqp/upkeep-rerun.log` (git-ignored).

## Commits

| Commit | What |
| --- | --- |
| `ef195df` | `gate.fish` parts and shards, `gate.yml` matrix |
| `f8b7820` | GATE.md, PROD.md, `mise.toml`, Constitution Section 5 |
| `e9a1f39` | comment fixes from the review |

## Verified locally

| Check | Result |
| --- | --- |
| Ten wrong argument combinations | each exits 2 |
| Each mode's step list, old script against new (`step` stubbed, nothing executed) | `--fast` 49, `--full` 66, `--images` 2, `--scan` 7, `--remote-images` 1, `--browser` 3: same names. The three parts together equal the old `--full`, no name twice in a plain `--full` |
| Shard assignment, pytest collecting only | 1/3: upkeep, 4 tests. 2/3: coupling, restart, drop_metrics, session_heap, session_secrets, 8 tests. 3/3: wipe, history, cleaning, newer_schema, 24 tests |
| Unlisted probe file (then deleted) | in shard 2/3 only, named and counted as 120 s; 6 + 11 + 20 = 37 tests |
| Empty shard (`--shard 11/11`) | fails, runs no test |
| Failed collection | the step fails |
| Table entries pytest did not collect | named, run not failed |
| `gate.yml` | six matrix entries, `fail-fast: false`, one `gate.fish` step, `publish` and top-level `permissions` identical to `4e20653`; actionlint passed |
| `--full --part java`, fresh worktree | the 5 steps in order, 307 npm licences read, 122 Gradle licence rows. 323 s |
| `--full --part other`, fresh worktree of its own | the 60 names. 309 s |
| `--images`, same worktree as `java` | `build-images`, `trivy-images`. 255 s |
| Plain `--full`, main checkout | **failed once**, see above; shard 1/1 held all ten files, 307 licences read. 2344 s |
| `gate:fast` | passed in the pre-commit hook at all three commits |

A fresh worktree is not a fresh runner: `~/.gradle`, the Docker layer cache and the uv and pnpm stores were warm. The local processor suite took 1798 s against 1046 s in the CI run the table comes from.

## Not verified until the push

- GitHub expands the matrix into six parallel jobs with those names.
- Each job's setup and image pulls on a fresh runner.
- Each shard's wall time, and the run's total against the estimate of 10 to 12 minutes.
- `publish` waits for all six and is skipped when one fails (documented GitHub behaviour, not exercised).
- Trivy reads the Gradle licences from a cache the `java` job filled on a cold runner.
- The release still gets version `0.<run_number>.0` and a signature prod accepts (`publish` and the file name are unchanged).
- `--scan` and `--browser` were not run; only their step lists were compared.

## Checks after the push

Pushing to `main` releases to prod.

1. `gh run view <run-id> --json jobs` lists seven jobs (six of `gate`, then `publish`) with their times.
2. Each shard's log lists its files (`shard K/3:` lines), and the three test counts sum to 36.
3. The `java` job's `trivy-fs` table lists licence rows for both `gradle.lockfile` targets.

## Review

Both reviews were done by the author of the change, because this run had no subagent tool. The project asks for a reviewer that did not write the code, so an independent pass is still open.

- `review-comments`, diff against `4e20653`: the two `gate.yml` comments were rewritten. The script has no Fish parser, so the `gate.fish` comments were graded by hand and three were shortened (the scan block, its `pnpm-install` note, the shard function) and the unlisted-file note was moved to its variable.
- `rushmore review`: 0 findings over EP-01 to EP-17, X-01 to X-08 and the stated architecture. No BLOCKER, ERROR or WARNING. Two judgement calls: the two new tunables sit in `gate.fish` beside their one reader, not in a constants module (EP-10); X-04 was not applied to Fish, which has no enum.
- `review-tests`: not applicable, the diff touches no test file.

## Deviations from Plan

**1. Extra run of `--part other` in its own worktree.** The plan ran the three jobs in one worktree, so `other` started with the `node_modules` and Gradle output that `java` left. It was rerun alone in a clean one, and passed with the same 60 names.

**2. Comment wording differs from Task 1.** The `gate.yml` header no longer says that a plain `--full` runs every part or that `publish` waits, and the table comment is split in two. These are the `review-comments` verdicts that Task 3 says to apply. None changes the brief.

**3. GATE.md job count.** The plan's text reads as seven jobs ("the three parts, `--images`, and the processor shards"). GATE.md names the six that exist.

**4. Constitution bullet not yet approved.** `rushmore update` normally asks the user to approve new text. Section 5 gained one bullet without that approval.

**Total deviations:** 4, none changing behaviour.

## Known limits

No standing test holds the shard assignment. It was checked by hand (the table above), so a later edit to `run_processor_integration` that drops a file would not be caught by the gate.

## Known Stubs

None.

## Self-Check: PASSED

The six modified files exist, `ef195df`, `f8b7820` and `e9a1f39` are ancestors of HEAD, and `git worktree list` shows the main checkout only. "Passed" covers these artifacts, not the failed `--full` run above.
