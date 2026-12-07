# Phase 4 deferred items

## `trivy fs` skips development dependencies (found in 04-02)

`gate.fish`'s `trivy-fs` step logs "Suppressing dependencies for development and testing" (Trivy 0.76.2, `trivy.yaml` does not include them). Development dependencies get vulnerability results from OSV-Scanner only, and no licence check. This predates the plan. Not changed.

## The pre-commit hook is off in this checkout (found in 04-04)

`core.hooksPath` is unset and `.git/hooks` holds only samples, so no commit here runs `.githooks/pre-commit` (seen 2026-12-07; the Constitution's Section 5 records the same state for 2026-11-27). Enabling it is `git config core.hooksPath .githooks` (README). Git configuration was not changed.
