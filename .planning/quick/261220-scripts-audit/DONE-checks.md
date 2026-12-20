# Scripts audit, "checks" half: what was carried out

2026-12-20. From `11c8578a`: 10 files, 103 lines added, 357 deleted (`git diff --shortstat`); without `docs/` and
`README.md`, 96 added, 350 deleted, net **-254**. `gate.fish` went from 940 to 777 lines. Nothing was pushed.

Line figures below are `git show --numstat` without `docs/` and `README.md`.

| Change | Commit | Net lines |
| --- | --- | --- |
| Stall-time report dropped | `a46d1603` | -32 |
| Per-member `uv lock` steps dropped | `99e6c24d` | -2 |
| One-command wrappers inlined | `9dd611fc` | -28 |
| Plain `hadolint` and `actionlint` | `80e792c8` | -11 |
| `osv-scanner -r .` | `ba4fc122` | -18 |
| Schema compatibility as a pytest | `6d5a887b` | -103 |
| Shards as file lists in `gate.yml` | `a1d744e2` | -60 |
| Review fixes | `5319c367` | 0 |

## How each was verified

Each commit also passed the pre-commit fast gate.

- **Stall report:** the browser step's function, run with a stubbed `mise`, returns 7 and 0 as `mise` does.
- **`uv lock`:** a planted pin change in each service's `pyproject.toml` makes the root `uv lock --check` exit 1.
- **Wrappers:** a type error and a forbidden import in each service, and a missing import in the console, fail the
  five steps; the clean tree passes. `browser-cluster` was run with a stubbed `mise` only.
- **`hadolint`, `actionlint`:** a planted Dockerfile and workflow fail, as does each empty set.
- **`osv-scanner`:** same four lockfiles and package counts as before. On a copy of the tree: no lockfile exits 128,
  a corrupt `uv.lock` or `pnpm-lock.yaml` 127, a vulnerable `requirements.txt` 1.
- **Schema test:** a required field added to `VehiclePosition.avsc` makes the registry answer 409 and both tests
  error; a process id appended to the script's output fails the equal-ids case; the clean tree passes.
- **Shards:** `gate.yml`'s matrix args and `env`, expanded by bash and run through `gate.fish` with pytest set to
  collect only, give 3 + 8 + 24 = 35 ids, none twice, equal to the suite collected before the change. A new
  unlisted file lands in shard 3. A mistyped path exits 4, an empty selection 5, and misuse of the arguments 2.
  `actionlint` passes.

## Guards kept, and what changed in behaviour

- Kept: the "found nothing" guards of `actionlint`, `ast-grep` and `sqlfluff` (the audit proposed removing the
  last two). `hadolint` and `osv-scanner` now fail closed by their own exit status.
- `actionlint` now also reads `.yaml` workflows. `osv-scanner` skips what git ignores; no tracked file is ignored.
- The schema check has no exit status 2 for "could not check"; pytest fails either way. It is no longer a named
  step: it runs inside `pytest-hfp-feed-ingest-integration`, CI part `other`.
- Shard 3 runs `--except $SHARD_1 $SHARD_2`, not hand-written `--ignore` flags, so a file removed from a list
  falls into shard 3 instead of running nowhere. Deleting a whole matrix entry still drops its files.

## Dropped

- `trivy_policy.fish` stays: the audit calls `gate.fish` its only reader, but `scripts/cluster/deploy/publish.fish`
  sources it too.
- The `ast-grep` and `sqlfluff` guards stay (fail-closed rule).
- Not attempted, as instructed: the conftest/Rego manifest and digest rules, dropping the browser report check.
- `rushmore update` not run: no line of `CONSTITUTION.md` names anything that changed.

## Reviews

`rushmore` review rules, the comment rubric and the test rules were applied by reading the diff. The
`review-comments` ledger script and the `review-tests` ledger and mutation passes were **not** run.

- The new test sits in the ingest's tests but covers `shared/libs/schema-registry`, because the fixtures are there.
- A breaking schema is refused by an automated case, added after the review (`REVIEW.md`, "After the review").

## Not verified

- No CI run: nothing was pushed. GitHub's handling of the job `env` and the matrix args is proven only by the local
  expansion in bash and `actionlint`.
- Shard run times: the lists carry the audit's measured split; nothing was timed.
- `gate.fish --browser` and a nonprod deploy were not run.

## Full gate

`fish scripts/checks/gate.fish --full` on `5319c367`: `gate: full passed`, exit 0; 63 PASS lines, no FAIL. The
ingest's integration tests gave 42 passed (the two schema cases among them), the processor's, unsharded, 35 passed
in 25 min 15 s.
