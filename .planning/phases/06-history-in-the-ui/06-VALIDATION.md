---
phase: "6"
slug: "history-in-the-ui"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-21"
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for Phase 6, the server side of history (split on 2026-12-21, D-23). The
> requirement-to-test map is `06-RESEARCH.md` "Validation Architecture", rows PLAN-01 and PLAN-05; the test command of
> each task is in its plan. The client-side items (Storybook, visual regression, local serving of the built client,
> lint-gate proofs, the look of the cursor) belong to Phase 06.1, and the Vercel deployments to Phase 06.2.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | JUnit 5 (console-server), pytest 9.2.0 (refinement-processor, hfp-feed-ingest), Vitest 5.1.1 (one client parser case), Playwright (`tests/browser`, page-load and scenario-map only) |
| **Config file** | `services/refinement-processor/pyproject.toml`, `shared/configs/java/settings.gradle.kts`, `tests/browser/playwright.config.ts` |
| **Quick run command** | the one touched file, e.g. `uv --directory services/refinement-processor run pytest <file>` or `shared/configs/java/gradlew -p shared/configs/java :console-server:test --tests <Class>` |
| **Full suite command** | `fish scripts/checks/gate.fish --full`; `mise run gate:browser` by hand |
| **Estimated runtime** | not measured |

## Sampling Rate

- **After every task commit:** the touched service's suite and `mise run gate:fast`
- **At plan close:** the matching browser project, only if client, server or deploy changed
- **Before `/gsd-verify-work`:** everything once
- **Order:** plans 06-08 to 06-14 run one at a time (waves 5 to 11). `nonprod:deploy` ships the working tree, so a check on nonprod says something about a plan only when no other plan is half-written in it

## Wave 0 Requirements

- [ ] Container fixture for `console-server` in the processor's integration suite (search for an existing one first, `X-07`; plan 06-13)
- [ ] A container fixture for the history reader in the processor's integration suite (plan 06-09)
- [ ] Reports of the reader's and the boundary's integration cases on a base relative to now, inside the 7 kept days, not on `conftest.py`'s `T0` of 2026-12-01 (plans 06-09, 06-11, 06-13)

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The read path's numbers hold on this server | PLAN-01 (SC-3) | Measured on nonprod under load, with the user's checkpoints (plan 06-01) | `docs/spikes/C-046-history-read-path.md` rules and "Rework result" |
| The upkeep's `/tmp` holds the sort's spill at prod's row count | PLAN-01 | Read on nonprod on a scratch day of 83,000,000 rows (plan 06-15) | plan 06-15 Task 3 |
| The same on prod | PLAN-01 | Only prod's first night after the release shows it; read-only | `docs/engineering-practices/PROD.md`, the upkeep's check of plan 06-15; handed to the user by plan 06-14 |
| The built reader stays in 896 MiB and answers in 5 s | PLAN-01 | C-046's harness had no web server, refresh thread or bucket scan; the 5 s need a sorted full-size day on nonprod, and without one the record says they were not read | plan 06-14 Task 1 |
| The release of the reader to prod | PLAN-01 | A push to `main` releases to prod; only the user pushes, and not before the reader fits prod's memory | plan 06-14 Task 3 |

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] No 3 consecutive tasks without automated verify
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
