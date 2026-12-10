---
phase: "04"
slug: "live-map-hardening"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-07"
---

# Phase 04 — Validation Strategy

The test framework, commands, requirement-to-test map and sampling rate are in `04-RESEARCH.md` under
"Validation Architecture". "Which tests to run when" in `CLAUDE.md` holds over it. Task rows are filled by
`/gsd-validate-phase 4` once plans exist.

## Wave 0 Requirements

- [ ] Package approval for the axe and ajv packages.
- [ ] `tests/browser/boundary.spec.ts`, `tests/browser/accessibility.spec.ts` (titles tagged `@live` or `@emulator`). 2026-12-10: the event-schema half of the boundary spec moved to the services' tests in plan 04-38 (EP-16).
- [ ] Console tests for staleness, latency window, halt state, clock sample.
- [ ] Server tests for the stop-event mapper, halted state, server-time controller.
- [ ] Scenario model support for stop reports.

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Keyboard pass with visible focus | SERVE-09, VER-10 | Focus visibility over the map is judged by eye | Visible browser, tab through every control |
