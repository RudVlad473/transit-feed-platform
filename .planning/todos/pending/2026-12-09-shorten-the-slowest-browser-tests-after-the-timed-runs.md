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
