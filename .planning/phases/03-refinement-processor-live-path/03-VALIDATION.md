---
phase: "3"
slug: "refinement-processor-live-path"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-06"
---

# Phase 3 — Validation Strategy

The requirement-to-test map and the Wave 0 gaps are in `03-RESEARCH.md`, "Validation Architecture". The plans carry
the per-task commands.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest (+ Hypothesis, import-linter), JUnit 5 + ArchUnit + jetCheck, Vitest, Playwright |
| **Config file** | each service's own; `services/refinement-processor/pyproject.toml` is a Wave 0 gap |
| **Quick run command** | the touched service's suite and `fish scripts/checks/gate.fish --fast` |
| **Full suite command** | `fish scripts/checks/gate.fish --full`, then `fish scripts/cluster/cluster.fish run -- fish scripts/cluster/test_mode.fish run` |
| **Estimated runtime** | not measured |

## Sampling Rate

- **While editing a test:** only that file or class
- **Before a task's commit:** the quick run command
- **Closing a plan:** the matching browser spec, only if the console client, console server or deploy changed
- **Closing the phase:** everything once, then `/review-tests --depth full`, `/rushmore review`, `/review-comments`

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| PySpark memory, lag and latency recorded | SPIKE-06 | a measurement against D-10 to D-12 | run the pruned image as a pod with the whole stack; record under `docs/spikes/` |
| Health wait fails with the processor down | folded todo | drives the real cluster | scale the processor to 0 and expect the wait to fail |

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
