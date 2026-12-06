---
created: 2026-12-06T00:00:00.000Z
title: Introduce a stratification strategy for tests/browser
area: tests
severity: maintainability
files:
  - tests/browser/playwright.config.ts
  - tests/browser/cluster-smoke.spec.ts
  - tests/browser/debug-readout.spec.ts
  - tests/browser/feed-burst.spec.ts
  - tests/browser/feed-malformed.spec.ts
  - tests/browser/feed-properties.spec.ts
  - docs/engineering-practices/CONSTITUTION.md
  - CLAUDE.md
---

## Problem

The user (2026-12-06): stratify the tests in `tests/browser`, after plan 03-11's executor is done, as a
separate todo (not part of phase 3).

Today the strata are implicit. There is one Playwright project (`chromium`), one worker, a 900 s
`globalTimeout`, and two title tags: `@live` (needs the cluster and the live HSL feed) and `@emulator`
(needs test mode; excluded by `grepInvert` unless `FEED_TEST_MODE=1`). A third tag, `@deck`, appears on
two cases. Everything else is chosen by file name or a `--grep-invert` typed into a plan's command (plan
03-11 excludes "a building tile already received" that way).

Observed 2026-12-06 on a fresh cluster: `cluster-smoke.spec.ts` ran 12 cases in 15.0 min; one map
tile-cache case hit its 300 s timeout in that run and passed alone in 50.7 s. The first-run failure
and the pass are the same case under different load, so the suite cannot say whether a failure is the
code, the live tile origin or a slow host.

## Solution

Not decided; this todo is the decision to make one. Questions for the design:

1. Which strata exist and what separates them: needs-the-live-feed vs deterministic (test-mode
   emulator), seconds vs minutes, needs a GPU-less WebGL map vs plain DOM, depends on the external tile
   origin vs self-contained.
2. How a stratum is selected: Playwright projects (own timeout, retries, workers, `grep`) rather than
   title tags plus `--grep-invert`, so a plan names a project, not a regex.
3. Per stratum: timeout, retries (today one retry for all, justified only for the live feed), and which
   stratum runs when (CLAUDE.md "Which tests to run when": browser specs at plan close only when the
   console or deploy changed).
4. The slow tile-cache case: its own stratum or a measured budget, so a 300 s timeout is a finding.
5. Record the strata and the selection rule where the Constitution keeps test setup, and update the
   commands in the phase plans that grep-invert by hand. Run `rushmore update` afterwards.

Evidence before design: time every case over a few runs (the list reporter already prints it), then
group by cause of slowness.
