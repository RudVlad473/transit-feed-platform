# Phase 4 deferred items

## `trivy fs` skips development dependencies (found in 04-02)

`gate.fish`'s `trivy-fs` step logs "Suppressing dependencies for development and testing" (Trivy 0.76.2, `trivy.yaml` does not include them). Development dependencies get vulnerability results from OSV-Scanner only, and no licence check. This predates the plan. Not changed.
