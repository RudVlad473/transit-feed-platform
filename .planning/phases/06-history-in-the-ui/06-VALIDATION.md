---
phase: "6"
slug: "history-in-the-ui"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-21"
---

# Phase 6 — Validation Strategy

> Per-phase validation contract. The requirement-to-test map is `06-RESEARCH.md` "Validation Architecture";
> the test command of each task is in its plan.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.1 (client), JUnit 5 (server), pytest 9.2.0 (processor), Playwright (`tests/browser`) |
| **Config file** | `services/console-client/vite.config.ts`, `services/refinement-processor/pyproject.toml`, `tests/browser/playwright.config.ts` |
| **Quick run command** | the one touched file, e.g. `pnpm --dir services/console-client exec vitest run <file>` |
| **Full suite command** | `fish scripts/checks/gate.fish --full`; `mise run gate:browser` by hand |
| **Estimated runtime** | not measured |

## Sampling Rate

- **After every task commit:** the touched service's suite and `mise run gate:fast`
- **At plan close:** the matching browser project, only if client, server or deploy changed
- **Before `/gsd-verify-work`:** everything once

## Wave 0 Requirements

- [ ] Storybook and Vitest browser project, both viewports, axe failing mode
- [ ] Visual-regression project and baseline environment
- [ ] Local serving of the built client for browser specs
- [ ] Container fixture for `console-server` (search for an existing one first, `X-07`)
- [ ] Lint-gate proofs (stray hex, sibling import)

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Look and scrub feel at 1440×900 and 390×844 | PLAN-02 | Judged in a visible window (CLAUDE.md) | `mise run nonprod:open`, compare with the mocks |
| Vercel deployments reach their server | PLAN-02 | Needs the user's Vercel account | open each deployment URL, watch the live stream |

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] No 3 consecutive tasks without automated verify
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
