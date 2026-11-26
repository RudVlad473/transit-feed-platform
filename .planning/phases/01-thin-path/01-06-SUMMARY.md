---
phase: 01-thin-path
plan: 06
subsystem: spike-tooling
tags: [hfp, kafka, load-harness, fish, confluent-kafka, spike-02]
requires: [01-01]
provides:
  - scripts/capture_hfp_at.fish, a timed recorder of the HFP Position feed
  - scripts/load_recorded_hfp.py, produce and consume subcommands for SPIKE-02 and SPIKE-04
  - a detached 08:00 Helsinki recording of one hour, waiting (see "Capture process")
affects: [01-07, 01-09, 01-13]
tech-stack:
  added: [confluent-kafka==2.16.2 (inline uv metadata of load_recorded_hfp.py)]
  patterns: [uv inline script metadata, fish script with a plain-line status file]
key-files:
  created: [scripts/capture_hfp_at.fish, scripts/load_recorded_hfp.py]
  modified: []
decisions:
  - "Producer partitioner is murmur2_random so key placement matches Java clients; plan 01-07 writes it as producer_partitioner in contracts/event-log.json and plan 01-09 reads it there"
  - "The capture runs from a staging directory in /tmp, not from the worktree, so it survives the worktree's removal"
  - "load_recorded_hfp.py clamps stale tsi values into the first and last busy second instead of dropping them"
status: complete
metrics:
  duration: about 1h30m
  completed: 2026-11-25
actuals:
  tokens: 5200
  tasks: 2
  commits: 3
plan_head_before: e44e697c95190d02d6e1b8a8b6491cb934ea0cbf
plan_head_after: 8b3ac1fb64fe11e788ba29f2bea4a63c402a6772
---

# Phase 01 Plan 06: Capture and load harness Summary

A detached recorder is waiting for 08:00 Helsinki on 2026-11-26, and a Kafka load harness paces a recorded file at a multiple of its rate; the harness is proven by a broker-less dry run only, not against a broker. `commits: 3` counts the task commits and not the commit of this summary.

## Capture process (read this before plan 01-13)

- Planned start, from the status file: `2026-11-26T06:00:00Z`, `2026-11-26 08:00:00 EET`, duration 3600 s, state `waiting`, process id 568324 (launched 2026-11-25 about 19:15 Helsinki).
- It runs from a staging directory, not from the repository: `/tmp/hfp-capture-0800/` holds copies of `scripts/capture_hfp_at.fish` and `scripts/sample_hfp.py`, and the outputs are `/tmp/hfp-capture-0800/data/hfp-vp-0800.jsonl`, `capture-0800.status` and `capture.log`. The plan launched it with repository-relative paths, but the worktree this plan ran in is removed when the plan returns, which would have taken the sampler script, the status file and the recording with it. `/tmp` is on the ext4 disk (Constitution Section 2), and 859 GB were free.
- Plan 01-13's precondition reads `data/capture-0800.status` and `data/hfp-vp-0800.jsonl` in the repository. After the capture reads `state: finished`, copy both from the staging directory into the repository's `data/` (ignored by git), then trash the staging directory with `trash-put`. If the status reads `failed`, or the process is gone while `waiting` or `recording` (a WSL shutdown or a host sleep kills it), relaunch from the repository: `nohup fish scripts/capture_hfp_at.fish 08:00 3600 data/hfp-vp-0800.jsonl > data/capture.log 2>&1 &` then `disown`, and plan 01-13 waits for the next 08:00.
- Check it is alive with an anchored pattern: `pgrep -af '^fish /tmp/hfp-capture-0800'`. The plan's `pgrep -f 'capture_hfp_at.fish 08:00 ...'` also matches the shell that runs the check (its own command line contains the pattern), so it can pass with no capture running.
- Nothing under `data/` is tracked: `git status --porcelain data` prints nothing.

## What was built

- `scripts/capture_hfp_at.fish` (fish): arguments `HH:MM`, seconds, output path, `--dry-run`. Computes the next `HH:MM` in `Europe/Helsinki` with `TZ=Europe/Helsinki date -d` (calendar-day arithmetic, so a daylight-saving change does not shift it), waits in a loop that compares the wall clock at least every 30 s (a host sleep ends the wait late by seconds, not by the sleep), runs `sample_hfp.py -t vp -n 0 -s <seconds> -o <file>`, and keeps `capture-<HHMM>.status` beside the recording through `waiting`, `recording`, `finished` (with `lines:` and `finished_utc:`) and `failed` (with the sampler's exit code). `--dry-run` prints the plan and touches no file.
- `scripts/load_recorded_hfp.py` (uv inline metadata, `requires-python >=3.13`, `confluent-kafka==2.16.2`):
  - `produce`: key is the topic's `operator_id/vehicle_number` (regex on the topic, never the payload `oper`); value is the compact payload JSON; one recorded second of messages is spread over 1/M seconds, gaps between recorded seconds kept, file looped past its span; producer `partitioner=murmur2_random` (comment gives the reason), `acks=all`, `linger.ms=5`, `compression.type=lz4`, CreateTime stamped by the client; topic created through `AdminClient` with replication factor 1 after deleting an existing topic of that name; prints `sent`, `achieved_rate_per_s`, `target_rate_per_s`, `rate_ok` (within 5 percent) and delivery counters, and exits 1 if any message was not acknowledged.
  - `produce --dry-run`: no broker; prints planned messages per second (mean, min, max), key count, the five busiest keys, the share per partition computed with a pure-Python port of Kafka's murmur2, and the busiest partition.
  - `consume`: one consumer from the latest offset, auto-commit off, a dict keyed by record key as the state stand-in, time lag `now - record timestamp`, a JSON line every 10 s with count, p50, p99 and max, and a summary with `max_lag_ms` and `under_10s`. A run that saw no record reports `under_10s: false` and exits 1, so an empty run cannot read as a pass.
  - The recording is indexed once (tsi, key, byte offset per message in compact arrays) and lines are read back by offset at send time, so an hour of Position reports is not held in memory.

## Verification run

| Check | Result |
|-------|--------|
| `fish -n scripts/capture_hfp_at.fish` | exit 0 |
| `--dry-run` | exit 0, prints planned start `2026-11-26 08:00:00 EET`, creates no file; bad time, bad duration and missing arguments exit 2 |
| capture end to end, three real runs against the live feed (3 s and 15 s recordings, start one minute ahead) | `waiting`, `recording`, `finished` with `lines:`; the first run exposed a bug (see Deviations) |
| capture failure path (output path is a directory) | `state: failed`, `sampler_exit_code: 1` |
| `produce --dry-run` on the 2-minute sample (109,303 lines, 0 skipped), 4 partitions, M 1.5, 10 s | exit 0; 813 keys; shares 0.26/0.24/0.22/0.28 sum to 1.0; busiest partition 3 at 0.282; every printed key matches `\d{4}/\d{5}` (`0040/00075`, ...) |
| `ruff check . && ruff format --check .` | both exit 0 (the whole repository, 70 files) |
| `murmur2` against six vectors from Kafka's `UtilsTest` (`21`, `foobar`, the two a-little-bit strings, the long `lkjh...` string, `abc`) | all six equal; the vectors are from my memory of that test file, not fetched, so the agreement of two independent sources (memory and the port) is the evidence |
| `produce` and `consume` against a closed port (topic creation stubbed for the `produce` run) | client construction accepts every setting including `murmur2_random`; the paced loop enqueued 5,613 messages in 3 s (target 1,871 a second) and reported `sent: 0`, `rate_ok: false`; `consume` printed `under_10s: false`; `produce` against a closed port without the stub prints a `kafka error` line and exits 1 |

Not verified: anything that needs a broker. `AdminClient` topic delete and create, real delivery, the achieved-rate check when sends succeed, the consumer's lag numbers, and the `murmur2_random` placement against a live librdkafka (the port is checked against Kafka's vectors; librdkafka's `murmur2_random` is documented as the same function, which I did not test). The plan forbids starting Kafka here, so plan 01-13's smoke run is the first real test of these paths.

## Observations for plan 01-13

- The Position feed ran at about 1,010 to 1,130 messages a second in the sample taken about 19:00 to 19:10 Helsinki (evening, not 08:00): `recorded_rate_per_s` 1,012 on the 2-minute sample, 1,127 over its steady part. docs/stack/SPIKES.md C-019 plans around 540 a second average and 810 as 1.5 times; the 08:00 re-measure may differ, and this is one evening sample, not a measurement of the question.
- With 813 keys and 4 partitions, the murmur2 placement gave the busiest partition 28.2 percent of messages against 25 percent for an even split. That is key skew at one partition count on a two-minute sample.
- Raw JSON is larger than the Avro records, so byte rates are conservative, and decode cost is lower than the real consumer's (the plan's stated limit).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `string trim` in an `or` chain killed the capture after it recorded**
- **Found during:** Task 1, smoke run
- **Issue:** `set -l lines (wc -l <$output | string trim); or exit 1` exited 1 on success, because `string trim` returns 1 when it has nothing to trim. The status file stayed at `state: recording` and the process was gone.
- **Fix:** read the count without `string trim` and test `$status` of `wc` itself; a failed count now writes `state: failed`.
- **Files modified:** scripts/capture_hfp_at.fish
- **Commit:** e34f20d (the fix went in before that commit; the committed script and the launched copy both have it)
- Recorded in the learning queue.

**2. [Rule 3 - Blocking] The status file followed the working directory, not the recording**
- **Found during:** Task 1, planning the survivable launch
- **Issue:** the status path was `data/capture-<HHMM>.status` relative to the working directory, so a capture writing elsewhere left its status behind.
- **Fix:** the status file sits in the recording's directory. For the plan's own invocation (`data/hfp-vp-0800.jsonl`) that is still `data/capture-0800.status`.
- **Files modified:** scripts/capture_hfp_at.fish
- **Commit:** 00ac200

**3. [Rule 3 - Blocking] Detached capture launched from a `/tmp` staging directory**
- **Issue:** see "Capture process". The plan's launch from the worktree would have lost the capture when the worktree is removed.
- **Fix:** copied the two scripts to `/tmp/hfp-capture-0800/scripts/`, launched with absolute paths. The plan's acceptance criterion "a process whose command line contains `capture_hfp_at.fish 08:00 3600`" holds; the command line carries absolute paths instead of `data/hfp-vp-0800.jsonl`. The recording is outside the repository until plan 01-13 copies it in. This is a directory outside the repository, which the user's rule on scratch work discourages; the alternative was a capture that cannot finish.

**4. [Rule 1 - Bug] Plan rate was wrong at the head of a recording**
- **Found during:** Task 2, first dry run: 505 planned messages a second against an expected 1,518
- **Issue:** a recording opens with about ten seconds of stale messages stamped before the rest (1 to 7 a second against about 1,125), and the plan paces by tsi, so the head of the plan was near-silent. The file order is not tsi order either (22 backward steps in 49 consecutive groups of a 3-second recording), so the groups are built from a global sort by tsi, with arrival order kept within a second.
- **Fix:** stamps before the first and after the last busy second (count at least half the median) are clamped into that second; no message is dropped. The dry run then planned 1,744 a second for M 1.5 (recorded 1,127 times 1.5 is 1,690; the first fifteen seconds are about 3 percent denser than the average).
- **Files modified:** scripts/load_recorded_hfp.py
- **Commit:** 8b3ac1f

**5. [Rule 2 - Missing critical] Exit codes for empty or failed runs**
- `produce` exits 1 when not every message was acknowledged, and `consume` exits 1 when it saw no record, so a dead broker cannot read as a result. Not in the plan.

### Not done as the plan said

- The plan's package install line names `confluent-kafka==<approved version>`: plan 01-01 approved the package, not a version. I pinned 2.16.2, the latest release with a binary wheel for the interpreter uv picks (an earlier probe with a guessed 2.12.0 tried to build from source and failed, so that version was not used). `uv.lock` for scripts is not created by this plan.
- No committed test for `murmur2` or the key regex: pytest is not wired (Constitution Section 2 says the first phase that writes a test wires it). The murmur2 check above was a one-off run, not a regression test. A wrong hash would silently skew SPIKE-02's partition shares, so a pytest case with those six vectors belongs in the plan that wires pytest.

## Auth gates

None.

## Known Stubs

None. `scripts/load_recorded_hfp.py` has no placeholder values; the produce and consume paths are unexercised against a broker (above), which is a verification gap, not a stub.

## Threat Flags

None beyond the plan's register: the recording holds public vehicle positions, it is outside git (`/tmp` staging now, `data/` later), and the capture has a fixed duration (T-01-09, T-01-10). T-01-SC: confluent-kafka and paho-mqtt are both `verified` in plan 01-01; the version was chosen here as stated above.

## Self-Check: PASSED

- FOUND: scripts/capture_hfp_at.fish, scripts/load_recorded_hfp.py
- FOUND commits: e34f20d, 00ac200, 8b3ac1f (all ancestors of HEAD)
- FOUND: capture process 568324, `state: waiting`, planned start `2026-11-26 08:00:00 EET`
- `git status --porcelain data` prints nothing
