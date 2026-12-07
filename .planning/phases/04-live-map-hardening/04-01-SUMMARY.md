---
phase: 04-live-map-hardening
plan: 01
subsystem: testing
tags: [playwright, k3d, gate]
requires: []
provides:
  - "gate.fish --browser, run by hand on the local cluster"
  - "check_browser_report.fish, which fails a named test that is skipped, absent or failed"
key-files:
  created:
    - scripts/checks/check_browser_report.fish
    - scripts/checks/tests/test_check_browser_report.py
  modified:
    - scripts/checks/gate.fish
    - docs/engineering-practices/CONSTITUTION.md
key-decisions:
  - "D-15: no CI workflow runs the browser specs"
requirements-completed: []  # VER-09 and VER-10 are finished by later plans
---

# Phase 4 Plan 01: `gate.fish --browser` tracer

**The gate has a `--browser` mode that runs a named browser test on the local cluster; the CI job built for it was removed on the user's decision.**

CI browser job: capacity:local-only

The outcome token is the plan's closest one. The user's answer was to the offer "Take it out of CI, keep it local" ("1"),
given because hosted runners have no GPU; it was not a measured capacity limit.

## The one hosted run

CI run id: 47909043844
CI head SHA: a3a9766cba4deafca38b39c03fc275cbfec7f817

`gate` passed. `browser` failed after about 13 minutes: the cluster came up in 365 s, then test mode timed out waiting
for the `mosquitto` and `hfp-feed-ingest` rollouts, so no browser test ran. The cause of the timeout was not diagnosed.

## Local evidence (as reported by the executor of Task 1)

- With an always-exit-0 stub all 9 check tests failed; with the real script all 9 pass.
- `gate.fish --browser` exited 0 (320 s, then 302 s). With the named title excluded it exited 1 with `absent:`.
- `scripts/checks/tests` 264 passed; refinement-processor 73 passed; `gate.fish --fast` exit 0.

## Deviations

- `cf115e1` rewraps an over-long comment from earlier work so ruff passes.
- The mode truncates the old report before a run. A first version used `rm -f`, against the machine's ban, and ran twice.
- `core.hooksPath` is unset in this checkout, so `--fast` was run by hand.
- The `browser` job was removed from `gate.yml`; plan 21 was reduced to the `gate` job; plans 17 and 18, REQUIREMENTS
  and ROADMAP were reworded.

## Self-Check: PASSED
