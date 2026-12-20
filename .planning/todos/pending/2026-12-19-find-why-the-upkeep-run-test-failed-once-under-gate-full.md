---
created: 2026-12-19T00:00:00.000Z
title: Find why the upkeep run test failed once under gate --full
area: testing
severity: reliability
---

## Problem

`test_one_upkeep_run_compacts_the_seven_days_up_to_its_date_and_tidies_both_tables` failed once in a plain local
`gate.fish --full` on 2026-12-19 (35 passed, 1 failed). Its file passed on rerun with the same seed. The cause is
unknown: the test keeps only the tail of stderr, which did not hold the Python exception. The same failure in CI would
block `publish`. Logs: `build/261219-mqp/` (git-ignored).

On 2026-12-20, under two pytest-xdist workers (a heavier load than the gate's own), the same test failed in
`create_snapshots` with `Py4JJavaError: <exception str() failed>`, again with no Java cause in the kept tail. It is
not known to be the same failure. Log: `build/261220-gate-speed/xdist1.log`.

## Solution

Make the test keep enough of the upkeep's output to show the exception, then reproduce it under a full run.
