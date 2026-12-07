# Phase 4 deferred items

## `trivy fs` skips development dependencies (found in 04-02)

`gate.fish`'s `trivy-fs` step logs "Suppressing dependencies for development and testing" (Trivy 0.76.2, `trivy.yaml` does not include them). Development dependencies get vulnerability results from OSV-Scanner only, and no licence check. This predates the plan. Not changed.

## The pre-commit hook is off in this checkout (found in 04-04)

`core.hooksPath` is unset and `.git/hooks` holds only samples, so no commit here runs `.githooks/pre-commit` (seen 2026-12-07; the Constitution's Section 5 records the same state for 2026-11-27). Enabling it is `git config core.hooksPath .githooks` (README). Git configuration was not changed.

## The ingest's tests run on Python 3.14, its image on 3.13 (found in 04-06)

`uv --directory services/hfp-feed-ingest run python -V` prints 3.14.7 here (2026-12-07), while the Dockerfile's base is 3.13.18 and ruff and mypy target 3.13. `requires-python` is `>=3.13` and the repository has no `.python-version`, so a local test run is not on the interpreter that ships. This predates the plan. Not changed.
