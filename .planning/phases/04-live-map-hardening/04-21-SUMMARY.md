---
phase: 04-live-map-hardening
plan: 21
status: complete
requirements-completed: [VER-09, VER-10]
completed: 2026-12-10
---

# Phase 04 Plan 21: The push and CI's gate job

**`main` is pushed and CI's `gate` job is green on `5480235`, after two failures were fixed and pushed.**

The user authorized the push on 2026-12-10 (reply "1" to "Push `main`", asked with 248 unpushed commits).

CI final: green
CI run id: 48617582809
CI head SHA: 54802358d88d40e0a261568e8cb242e6fa97a8b2

## The two failures

| Run | Commit | Failed step | Cause | Fix |
|-----|--------|-------------|-------|-----|
| 48610851631 | `d2aec6c` | `gate.fish --full`: `tsc-browser`, `tsc-shared-base` | `tests/browser` installs `tsc6` only; a global `tsc` hid this locally. From this phase (plan 30). | `6ed0746`. Seen failing locally with the global `tsc` off `PATH`, then `gate.fish --fast` passed the same way. |
| 48613203843 | `6ed0746` | `gate.fish --images`: `trivy-images` | CVE-2026-136270 (glibc) and CVE-2026-53613 (util-linux), HIGH with fixes, in the base images. Not from this phase's change; the user chose to fix them. | `5480235`. `gate.fish --images` and `--fast` passed locally; the three images start their runtimes. |

The two fixes were not given a separate rushmore review (the plan's T-04-33 names one).

## Evidence for VER-09 and VER-10

- Browser boundary and accessibility: plan 18's `gate.fish --browser`, 6 of 6 at `da87b18`. It ran before `5480235` changed the service images; nonprod has not been redeployed with them.
- Event schemas: `gate.fish --full`, green in CI run 48617582809.

## Open

- Todo `2026-12-10-remove-the-image-package-upgrades-once-the-bases-have-them.md`.
