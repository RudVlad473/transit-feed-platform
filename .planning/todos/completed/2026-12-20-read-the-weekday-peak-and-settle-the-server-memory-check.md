---
created: 2026-12-20T16:00:00Z
title: Read Monday's weekday peak and settle the server memory check
area: cluster
severity: major
files:
  - .planning/phases/05.3-prod-environment/05.3-MEASUREMENTS.md
  - deploy/server/k3d/cluster-prod.yaml
completed: 2026-12-21
status: completed
---

## Problem

Phase 05.3 cannot be marked complete: its verification is `gaps_found` on one point. With both nodes
live, their highest readings plus the host's own use were 14,868 MiB, 92.9% of the server, against plan
09's limit of 90% (T-05.3-29). The user decides: accept it (override text in `05.3-VERIFICATION.md`),
shrink a node's use, or take a bigger server.

The weekday peak is also unread (user's decision of 2026-12-19: close on Sunday, the peak follows).

## Processor memory trial, 2026-12-20

Nonprod on the live feed, a fresh refinement-processor pod per variant, 4 minutes of warm-up, 10 samples over 5
minutes. Median anonymous memory of the pod, MiB: current settings 1,621 and 1,549; `MALLOC_ARENA_MAX=2` 1,385;
RocksDB bounded at 128 MB 1,573. So the arena setting saves about 160 to 240 MiB and the RocksDB bound nothing
beyond the noise. One run each; latency and the upkeep job were not measured. Raw files:
`netcup-hsl:/root/mem-trial/`.

## Solution

After 2026-12-21 07:05 UTC, and before any reboot of netcup-hsl (the timers are transient):

- Take the switch times from `ssh netcup-hsl cat /root/05.3-flag/flag.log` into `05.3-MEASUREMENTS.md`,
  then delete `/root/05.3-flag` and `build/05.3-flag`. With no `set=true` line, the peak did not qualify.
- Read both nodes' peak working sets; raise a cap if plan 09's rule asks. The week is a school holiday,
  so it understates a normal weekday.
- Put the server check to the user with those figures, record the answer, then close the phase with
  `/gsd-execute-phase 05.3`.
