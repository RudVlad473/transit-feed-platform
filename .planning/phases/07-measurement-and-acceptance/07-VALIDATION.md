---
phase: "7"
slug: "measurement-and-acceptance"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-27"
---

# Phase 7 — Validation Strategy

> Per-phase validation contract for Phase 7. It comes from `07-RESEARCH.md` "Validation Architecture"; the exact test
> command of each task is in its plan. The measurements are run once each, and what one cannot settle is recorded as
> not verified (D-04).

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest through uv (hfp-feed-ingest, refinement-processor, observability, `scripts/feed`), JUnit 5 through Gradle (console-server, event-log), Vitest 5.1.1 (console-client, jsdom and Chromium), Playwright 1.65.1 (`tests/browser`), promtool (alert rules) |
| **Config file** | `services/refinement-processor/pyproject.toml`, `services/hfp-feed-ingest/pyproject.toml`, `shared/configs/java/settings.gradle.kts`, console-client's Vitest config, `tests/browser/playwright.config.ts` |
| **Quick run command** | the one touched file, e.g. `uv --directory services/refinement-processor run pytest <file>`, `pnpm --dir services/console-client exec vitest run <path>` or `shared/configs/java/gradlew -p shared/configs/java :console-server:test --tests <Class>` |
| **Full suite command** | `mise run gate:full`, `mise run gate:images`, `mise run gate:browser`; or a push of a branch other than `main`, where `gate` runs all but the browser projects against nonprod |
| **Estimated runtime** | not measured |

## Sampling Rate

- **While editing a test:** that file or class
- **After every task commit:** the touched service's suite and `mise run gate:fast`
- **At plan close:** the matching browser project, only if client, server or deploy changed
- **Before `/gsd-verify-work`:** everything once (plan 07-19); after a fix, only what failed or what the fix touched
- **Order:** one plan at a time. `nonprod:deploy` ships the working tree, so a check on nonprod says something about a plan only when no other plan is half-written in it
- **Nonprod's page on Vercel:** `mise run nonprod:deploy-page` first, and the page's meta tag `commit` names HEAD; else the look says nothing about this tree

## Requirement and Criterion Map

| ID | Behaviour | Plan and task | Kind | Evidence |
|----|-----------|---------------|------|----------|
| SPIKE-03 | Lateness, grace period and duplicates of a real day | 07-11 T1 | measurement, already copied from prod | figures and queries in `docs/spikes/SPIKE-03-lateness-and-duplicates.md` |
| SPIKE-04 | The generator keeps its rate and touches no other broker | 07-13 T1 | unit cases, two dry runs, one smoke run | `uv run pytest scripts/feed/tests`, `build/07-13-*.log` |
| SPIKE-04 | Lag and memory at idle, 1x, 5x and 10x, and both triggers | 07-14 T1, T2 | measurement, one run per cell | `build/07-14-cell-*.log`, `build/07-14-slow-clients.json`, `docs/spikes/SPIKE-04-capacity-benchmark.md` |
| TUNE-01 | Each parameter confirmed or changed, with its source | 07-11 T2, 07-14 T2 | measurement; the existing suites on a changed value | the comments in `project.toml` |
| ACC-02, criterion 1 | Live vehicles, banner and past positions on a cluster made from nothing | 07-18 T1, T2 | browser specs and a look | `browser:scenario-map`, `07-ACCEPTANCE.md` |
| Criterion 2 | The two ADRs say whether their trigger was tripped | 07-14 T2 | record | ADR-tech-0009, ADR-tech-0012 |
| Criterion 3 | Values carry their provenance | 07-11 T2 | gate | `project.toml` |
| Criterion 4 | The model is valid and named by one convention | 07-16 T1 to T3 | gate step | `likec4 validate --max-warnings 0`, `likec4 format --check` |
| Criterion 5 | The diagrams' site is public | 07-17 T1 | one request without a login | status 200 |
| Criterion 6 | Every panel's query returns data; Grafana's memory is read | 07-12 T1 to T3, 07-15 T1, T2 | a pass over all queries through the forward; measurement | `ADR-tech-0031` |
| Criterion 7 | The processor is split by pod and behaves the same | 07-01, 07-02, 07-03 | existing suites, import-linter | case counts before and after |
| Criterion 8 | A wrong name fails the gate | 07-08 T1 to T3, 07-09 T1, T2 | rules seen red on known breaches | `build/07-08-verbs.txt`, `gate:fast` |
| Criterion 9 | The console is cut into slices and behaves the same | 07-04, 07-05 | steiger, unit cases, browser projects, committed images | no image changed |
| Criterion 10 | No story has a `play`; the checks are kept | 07-06, 07-07 | lint seen red, case counts, a planted violation | `component-desktop`, `component-phone` |
| Todo 2026-12-17 | One test file for each source file | 07-10 T1 | existing suites | case counts before and after |
| All | The whole tree | 07-19, 07-20, 07-21 | everything once, the reviews, `gate` on the released commit | `07-VERIFICATION-RUN.md`, `07-REVIEW*.md` |

## Wave 0 Requirements

- [ ] One shared component checked from a test file in a real browser, at both sizes, with a planted accessibility violation that fails it (plan 07-06 Task 1). Until that is seen red, no story loses its `play`
- [ ] The test file for the generator's pure logic in `scripts/feed/tests/` (plan 07-13 Task 1)

No test framework has to be installed.

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Lag and memory at 1x, 5x and 10x | SPIKE-04 | A measurement under load on a server that prod shares; run once, stopped when prod suffers | plan 07-14 Task 1, by the rules plan 07-13 writes first |
| Slow clients do not hold up a reading one | SPIKE-04 (ADR-tech-0009) | It counts only with eight or more stalled at once for 60 s; fewer is not verified | plan 07-13 Task 2 for the rule, plan 07-14 Task 1 for the run |
| Grafana fits the server beside both clusters | criterion 6 | Read from what both Prometheuses recorded over days | plan 07-15 Task 1 |
| Moving vehicles, the banner, past positions | ACC-02 | Looks and motion are judged in a visible window; the feed is HSL's | plan 07-18 Task 2 |
| Nonprod comes back as it was | ACC-02 | History rows, certificate and flag are compared before and after the stop | plan 07-18 Task 2 |
| The refactored page looks like the released one | criterion 9 | Two pages side by side, at two sizes | plan 07-19 Task 2 |
| The diagrams read well | criterion 4 | A valid model can still draw an unreadable view | plans 07-16 Task 2 and 07-19 Task 2 |
| Prod is healthy on the new release | all | Only the push of `main` shows it | plan 07-21 Task 2 |

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] No 3 consecutive tasks without automated verify
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
