---
phase: "05"
slug: "history-capture"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-12"
---

# Phase 05 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. The requirement-to-test table is in `05-RESEARCH.md`, "Validation Architecture".

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest (processor, ingest), JUnit 5 (console-server), Vitest (client), Playwright (browser) |
| **Config file** | the services' own, existing |
| **Quick run command** | `uv --directory services/refinement-processor run pytest` (likewise ingest); `./gradlew :console-server:test`; `pnpm --dir services/console-client run test` |
| **Full suite command** | `mise run gate:full`, then `mise run gate:browser` where client, server or deploy changed |
| **Estimated runtime** | not measured |

---

## Sampling Rate

- **After every task commit:** the touched service's suite and `mise run gate:fast`
- **After every plan wave:** browser specs only if the console client, console server or deploy changed, and only the matching project
- **Before `/gsd-verify-work`:** everything once; after a fix, only what failed or what the fix touched
- **Max feedback latency:** not set; no runtime measured

---

## Per-Task Verification Map

Filled from the plans' `<automated>` commands.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] SeaweedFS container fixture and bucket creation in the processor's `conftest.py`
- [ ] Trigger interval and catalog addresses settable by environment for tests
- [ ] A TCP forwarder in console-server's test support for the registry outage
- [ ] A stub OFREP server or a Flipt container for the ingest's flag tests

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| SPIKE-05 measurement record | SPIKE-05 | a measurement on the server, not a pass/fail test | `05-RESEARCH.md`, "SPIKE-05: what to measure" |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
