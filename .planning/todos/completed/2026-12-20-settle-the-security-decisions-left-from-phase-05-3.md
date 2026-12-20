---
created: 2026-12-20T16:00:00Z
title: Settle the security decisions left from Phase 05.3
area: security
severity: major
files:
  - docs/engineering-practices/SECURITY.md
  - shared/configs/supply-chain/.trivyignore.yaml
---

## Problem

Each needs the user:

- Scanner findings the executors accepted without the user: `KSV-0036`, `KSV-0023`, `KSV-0116`,
  `KSV-01010`, `KSV-0125` for `prod-2-platform.yaml`; `KSV-0036`, `KSV-0113`, `KSV-0108`, `KSV-0125` for
  `prod-5-front.yaml`; `KSV-0125` for `prod-3-jobs.yaml`.
- A release's signature does not cover its version tag, so someone who can write the package could give
  an older signed release a higher version.
- The security audit of 2026-12-20 reports a client IP address, probably this machine's public one, in
  the 05.3-05, -06 and -11 SUMMARY files on the public `origin/main`. Not confirmed. Removing it from
  the files does not remove it from git history.
- `CLAUDE.md` says nothing about prod; `05.3-08-SUMMARY.md` has a section that could be added.
- `docs/diagrams/system/infrastructure.deployment.md` has not been seen by the user.

## Result, 2026-12-20

Settled by the user: the scanner findings (AR-05.3-08) and the signing limit (AR-05.3-09) accepted; the two
client addresses removed from five SUMMARY files (still in git history); `CLAUDE.md` now has a "Prod cluster"
section. Left: the user has not looked at `docs/diagrams/system/infrastructure.deployment.md`.

## Solution

Put each to the user and record the answer.
