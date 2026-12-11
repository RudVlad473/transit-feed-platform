---
created: 2026-12-09T00:00:00.000Z
title: Shorten the slowest browser tests once plan 04-37's timed runs exist
area: tests
severity: maintainability
files:
  - tests/browser/playwright.config.ts
  - tests/browser/feed-properties.spec.ts
  - tests/browser/cluster-smoke.spec.ts
  - tests/browser/feed-quiet.spec.ts
  - tests/browser/feed-stop.spec.ts
---

## Problem

The user (2026-12-09): "why browser tests take so long? can we parallelize them or smth?", then "use best judgment" on the advice below.

Read from the config and specs that day, not measured: `workers: 1` and `fullyParallel: false`; per-test limits of 180 s by default, 240 s in `feed-burst` and `feed-malformed`, 600 s in `feed-properties` (one case measured at 4.9 min in plan 04.1-11), and up to about 5 min in `cluster-smoke`. Each test waits on the real pipeline (ingest, Kafka, Spark micro-batch, console stream, browser). One browser invocation reaches the 15 min global timeout, so the Constitution gives the suite as two invocations.

Parallel workers are not free: the tests read end offsets and keys from the same Kafka topics (`readEndOffset`, `readKeys` assume one partition), nonprod is capped at 6 GiB with about 4.4 GiB used idle, and a second `cluster.fish run --` is refused while one holds the lock.

## Solution

Decided 2026-12-09 (user: "use best judgment", taking the advice given): do not add workers now.

1. Plan 04-37's timed runs come first. Read from them whether a few tests dominate the total or many medium ones do.
2. If a few dominate: shorten those tests, not the run, for example a shorter configured staleness threshold or batch interval in test mode, which needs those values to be configurable (not checked whether they are).
3. Day to day, run one group (plan 04-32's folders); the whole suite runs at a phase's close, as CLAUDE.md's table says.
4. Only if many medium tests dominate: parallel workers inside a group whose specs isolate their data (their own vehicle ids, filtering by key), after a test that runs two of them together and fails if they interfere.

Open: which of 2 or 4 applies is decided by the timings, which do not exist yet.

2026-12-10: plan 04-38 removed the browser tests' Kafka reads and with them the slowest cases, so the concern above about shared topic offsets no longer applies.

## Resolution (plan 04.2-30, 2026-12-11)

Closed: no case dominates, so no workers are added and no test is shortened.

The timings read, from `tests/browser/playwright.config.ts` (2026-12-10) and plan 04.2-29's runs (2026-12-11, each
project alone through `mise run browser:<project>` after `mise run nonprod:deploy`):

| Project | Cases | Duration | Slowest cases |
| --- | --- | --- | --- |
| page-load | 10 (11 now) | 43.1 s (1.5 min with the 11th case, which observes for 8 s) | 20.0 s on 2026-12-10, 13.4 s on 2026-12-11 |
| scenario-map | 12 | 4.9 min | `feed-quiet` frozen report 47.9 s, `accessibility-banner-down` 46.1 s, `feed-quiet` whole Feed stops 45.1 s, about 66 s on 2026-12-10 |
| property | 2 | 1.6 min | 47.4 s and 47.1 s (46.4 s and 49.2 s after plan 04-38) |
| building-tiles | 2 | 1.3 min | tile not requested again 56.8 s (78 s on 2026-12-10) |

The whole suite in one invocation took 9 min 13 s on 2026-12-10 and 8.2 min before plan 04.2-29's edits. Of the 24
cases measured, the longest is 57 s (half of its project's 120 s); the time is spread over many cases of 10 to 57 s, each
waiting on the real pipeline, with the rest spent on 4 s to 15 s page loads. Advice step 2 (shorten the dominant
few) has no dominant few; step 4 (workers) is not taken: the cluster is capped at 6 GiB and a second
`cluster.fish run --` is refused while one holds the lock. Plan 04.2-34's closing run records the figures again.
