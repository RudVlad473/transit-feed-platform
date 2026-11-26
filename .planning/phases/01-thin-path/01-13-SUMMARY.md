---
phase: 01-thin-path
plan: 13
subsystem: event-log
tags: [kafka, partitions, retention, spike, lag, murmur2, lz4, avro]
requires:
  - phase: 01-thin-path
    provides: the recording and harness (01-06), the spike stack (01-03), the event-log contract (01-07)
provides:
  - docs/spikes/C-019-partitions-and-retention.md with the rate, the lag matrix, key skew per count and the retention budget
  - scripts/feed/load_recorded_hfp.py fixed so a cell's consumer reads every message once and reports its own percentiles
affects: [01-15, 05-release-1-measurement]
actuals:
  tokens: 10600
  tasks: 3
  commits: 3
plan_head_before: 017d2c69797d196da63fcae5ef86c0d0b2c17cda
plan_head_after: 2bb6369c64956125a99467a3faefa5269d94f382
tech-stack:
  added: []
  patterns: [one fresh topic and one fresh consumer group per cell, host pressure sampled beside the cell]
key-files:
  created:
    - docs/spikes/C-019-partitions-and-retention.md
  modified:
    - scripts/feed/load_recorded_hfp.py
  removed:
    - scripts/spikes/spike_stack.compose.yaml
key-decisions:
  - "No partition count is named as the smallest that keeps lag under 10 s at 1.5 times the rate: all four crossed 10 s, in windows that coincide with stalls of the whole virtual machine"
  - "Retention is sized against a stated 256 GB VPS budget (82.6 GB for Kafka after named reserves), not this host's free disk"
  - "Recommended retention.ms 48 h and a per-partition retention.bytes cap; the 1 GiB broker limit of plans 01-03 and 01-12 stalls and is raised to 2 GiB for the spike"
requirements-completed: []
duration: 5h40min
completed: 2026-11-26
status: complete
---

# Phase 1 Plan 13: SPIKE-02 partition count and retention Summary

The SPIKE-02 measurement ran on a 14:55 to 15:55 Helsinki afternoon recording (not the 08:00 window): 1,568 messages/s against the assumed 810, six lag cells in place of twelve, and a retention of 4 days at the average rate (2 at 1.5 times) against a 256 GB VPS budget; the smallest passing partition count is not named, because every count crossed 10 s in windows that line up with stalls of the whole host.

## What was built

- `docs/spikes/C-019-partitions-and-retention.md`: Question, Setup, Measured rate, Matrix, Key skew, Result for plan 01-15, Retention (budget, formula, longest lookback, recommendation, Iceberg), Limits, Notes. Every conclusion carries its sample size and time of day.
- `scripts/feed/load_recorded_hfp.py` (commits `81230fd`, `7d638eb`): the consumer reads from `earliest`, counts a re-read message apart and keeps it out of the lag figures, reports `assignments`, `reread`, `p50_lag_ms` and `p99_lag_ms`.
- `scripts/spikes/spike_stack.compose.yaml` removed with the stack (`docker compose down -v`); `load_recorded_hfp.py` and `capture_hfp_at.fish` stay.

## Figures

All from the recording `data/hfp-vp-0800.jsonl` (first 3,600 s of a capture that ran 14:55:00 to 16:10:01 Helsinki on 2026-11-26, 5,650,608 lines), read with `duckdb`.

- Rate: average 1,569.6 /s over all lines (1,568.1 /s for lines stamped inside the hour), median second 1,556, 95th percentile 1,647, 99th 1,655, busiest second 1,663, busiest minute 1,598.4 (15:54 to 15:55 Helsinki), quietest minute 1,468.0. 1.94 times the 810 assumption; 1.5 times the average is 2,354 /s. Mean line 471.0 B against 300 B assumed.
- Stale lines: 5,474 (0.0969%) stamped before the first line, up to 2,186 s early; counted in the arrival rate, left out of the stamped rate.
- Duplicates on `operator_id` plus `vehicle_number` and `tst`: 22.96% of lines are extra copies (29.8% on top of the distinct 4,353,211); copies come as 1, 2 or 4.
- Free disk of `/var/lib/docker` on this host: 842,385,559,552 B available of 1,081,101,176,832 B. Recorded as a fact about this machine and not used for retention.
- Matrix (maximum lag, 99th percentile, under 10 s, rate_ok): p1-x1.5 12.4 s, 0.95 s, no, yes; p1-x5 6.2 s, 0.80 s, yes, yes; p1-x10 1.03 s, 0.05 s, yes, yes; p2-x1.5 20.3 s, 1.06 s, no, yes; p4-x1.5 24.7 s, 2.37 s, no, yes; p8-x1.5 20.8 s, 4.94 s, no, yes. Every cell read every message once, with no delivery failure. The median 10-second window's 99th percentile was 9 to 39 ms in every cell.
- Key skew (busiest partition): 2 partitions 50.42%, 4 partitions 26.38%, 8 partitions 13.61%; partitioner `murmur2_random`.
- Bytes per message on disk, `du -sb` on the 1-partition 1.5x topic: 778,066,680 B over 5,659,824 messages = 137.5 B (log files 133.8 B); the 1 GiB pre-fix run gave 133.3 B. It varies with the batch a producer cuts: 104.5 B at 10x, 205.2 B at 8 partitions. A 300,000-line slice sent as the service's real Avro records with the same producer settings took 85.0 B against 131.3 B as JSON (0.648 times).
- Retention against 256 GB with 173.4 GB reserved (82.6 GB for Kafka, 142.6 GB before Iceberg exists): 18.64 GB/day at the average rate, so 4 days (7 before Phase 6); 27.96 GB/day at 1.5 times, so 2 days (5). 7 days needs 130.5 GB and 195.8 GB. Recommendation: `retention.ms` 172,800,000 (48 h) and `retention.bytes` per partition (82.6 GB − partitions × segment size) / partitions: 81.5, 40.2, 19.6 and 9.2 GB for 1, 2, 4 and 8 partitions with 1 GiB segments. At 5 times the average the cap shortens the window to about 21 h.
- Longest lookback the requirements name: one hour (the fixed-hour Replay of REPLAY-01/02, ACC-02, Phase 4 criterion 4); 24 h if TUNE-01's measured day is read from the log (not stated); no requirement names an outage length to survive.
- No spike measures Iceberg or Parquet bytes per day; C-021 records memory and whether the hops work. The 60 GB Iceberg reserve is a placeholder and holds 1.8 to 18 days at hypothetical Parquet sizes of 1.0 to 0.1 of Kafka's bytes. That is open.

## What was run

- Task 1: `duckdb` over the recording (line count 5,650,608 against the floor of 1,000,000), `docker info` and `df` for the data directory, `docker compose up -d --wait` (2 running services), a 60 s smoke on 1 partition (`rate_ok` true, 142,045 sent) and a 30 s rerun on 4 partitions after the fix (`rate_ok` true, 73,924 sent, 73,924 read).
- Task 2: six cells through a throwaway fish driver in `data/spike-c019/`, each in the background with the wait on a monitor loop with a ceiling; `data/spike-c019/*.summary.json` count is 6 (the plan's check reads 12; see Deviations). A host pressure sampler (`psi.log`, every 5 s) ran from the second cell.
- Task 3: `test -f docs/spikes/C-019-partitions-and-retention.md && ! test -e scripts/spikes/spike_stack.compose.yaml && test -z "$(docker ps -q --filter name=spike)" && markdownlint-cli2 docs/spikes/C-019-partitions-and-retention.md` exit 0 (0 issues). `fish scripts/checks/gate.fish --fast` passed before the first commit and before the last (12 PASS lines, 11 min each: see Deferred); the middle commit (`7d638eb`) got `ruff format` and `ruff check` only.

Not verified: that git invokes the pre-commit hook (`core.hooksPath` is unset here, as plan 01-14 noted); the VPS's vCPU count; whether the three isolated stalls of p1-x1.5 line up with host pressure (the sampler started after that cell); the Kubernetes disk-pressure thresholds behind the 15% free-space floor (general knowledge); how Kafka Streams consumers behave on more than one partition.

## Test-task rule

This plan adds no test file. The two harness fixes are covered by real runs in both directions, since the harness exists to drive a real broker: the unfixed consumer read 141,615 of 142,045 messages (`latest`) and 10,107,731 of 5,659,824 with a 2,023 s maximum lag (re-read after a lost group membership); the fixed one read 73,924 of 73,924, and a run in which the consumer was paused 60 s past its session timeout read 278,716 of 278,716 with 2 assignments and 215,174 re-reads set aside. No production line was flipped for a test, because there is no test file.

## Deviations from Plan

**1. [User instruction] Six cells, not twelve.** The coordinator relayed the user's scope change twice while the matrix ran. First: stop after p1 at all three multipliers if p1 passes; p1 failed at 1.5x (12.4 s), so that never applied. Second, replacing it: let the in-flight p2-x1.5 finish, stop if it passes, otherwise run p4-x1.5 only, then p8-x1.5 only, and never run p2, p4 or p8 at 5x or 10x. p2, p4 and p8 all failed at 1.5x, so all three ran. Cells run: p1 at 1.5x, 5x, 10x; p2, p4, p8 at 1.5x. The plan's check for 12 summary files reads 6. The consequence for the result: the smallest count that held at 5x and at 10x is 1 only because 1 is the only count tested there. Stated in the document under Setup and Limits.

**2. [User direction] Retention sized from a 256 GB VPS budget, not the plan's formula.** The plan's `floor(0.5 * free disk / daily volume)` on this host would give 22 days. The brief set the target as a VPS with 8 GB of memory and 256 GB of disk, named reserves, a 1.5-times table, a `retention.bytes` cap and the longest lookback. The document records the 0.5 formula only as the rejected alternative.

**3. [Rule 1 - Bug] The consumer missed the start of the topic.** Found by the smoke run: `auto.offset.reset: latest` joined after the opening burst began (141,615 of 142,045 read). Fixed with `earliest`, since `produce` recreates the topic. Verified: 73,924 of 73,924. Commit `81230fd`.

**4. [Rule 1 - Bug] A rejoin re-read the topic and polluted the lag.** Found on the first full cell: with nothing committed, a consumer that lost its group membership restarted at the earliest offset (10,107,731 read of 5,659,824 sent, maximum lag 2,023 s). Re-reads are now counted apart and excluded; the summary carries `assignments`, `reread`, `p50_lag_ms`, `p99_lag_ms`. Verified by pausing the consumer 60 s past its session timeout. Commit `7d638eb`. That cell's data is kept as `data/spike-c019/pre-fix.*` and is not in the matrix.

**5. [Rule 3 - Blocking] Broker memory limit raised from 1 GiB to 2 GiB.** On the 1 GiB broker the first cell hit the cgroup limit 8,166 times and had 45 s of memory pressure, with stalls of 11 to 13 s that measure the limit and not the partition count. The compose file was edited (`mem_limit: 2g`, heap unchanged at 512 MB) and the broker recreated; the limit was then hit 0 times. The file was removed in the final commit, so the edit has no lasting effect, and the finding is recorded in the document for SPIKE-04. Commit `2bb6369` removes the file.

**6. [Rule 1 - Bug] Driver script defects, scratch only.** A fish `begin ... end &` block and a function followed by `&` run in the foreground, which held the first cell's producer back 20 minutes; an unset suffix variable inside a concatenated string expanded to nothing and emptied the topic name. Both fixed in `data/spike-c019/run-matrix.fish` (git-ignored) before the cells that are reported ran. The driver was replaced once mid-matrix to apply the scope change: the new one adopted the in-flight p2-x1.5 cell's still-running consumer and producer (its producer's exit status was not observed and reads `null` in that summary; the harness's own summary line shows it succeeded).

**7. [Added measurement] Real-format bytes per message and host pressure.** Not in the plan: the Avro-versus-JSON slice and the host sampler, both asked for in the brief.

## Deferred Issues

- The gate's `gitleaks dir .` scans the git-ignored `data/` recordings: 6.23 GB in 9 min 34 s, so one `gate.fish --fast` run takes about 11 minutes while they exist. Logged in `.planning/phases/01-thin-path/deferred-items.md` (plan 01-14 owns the gate). Not fixed here.
- A re-run of the three 1.5x cells on a machine with nothing else running (about 2 h 15 min) would settle whether any count passes the 10 s test. Not done.
- `deploy/base/schema-registry/deployment.yaml` line 2 still names `scripts/spike_stack.compose.yaml` (a path that never existed; the file was under `scripts/spikes/`). Comment only, not touched.

## Authentication gates

None.

## Known Stubs

None.

## Threat Flags

None: the stack's ports were bound to 127.0.0.1 and it is removed. T-01-32 is mitigated: the document states the sample size, time of day and each limit beside its conclusions, and names no partition count.

## Self-Check: PASSED

- FOUND: `docs/spikes/C-019-partitions-and-retention.md`
- FOUND: `scripts/feed/load_recorded_hfp.py`, `scripts/feed/capture_hfp_at.fish`
- MISSING as intended: `scripts/spikes/spike_stack.compose.yaml`
- FOUND commits: `81230fd`, `7d638eb`, `2bb6369` (each an ancestor of HEAD)
