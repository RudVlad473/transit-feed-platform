# Speeding up `gate.fish --full` here: no safe speedup found

2026-12-20, on `d503b40f`. Nothing in the gate, the tests or the dependencies changed. Machine: WSL2, 4 CPUs,
8.7 GiB RAM, 2 GiB swap.

## Baseline (one sequential run, passed): 1992 s (33.2 min)

| Part | Seconds (from line timestamps) |
| --- | --- |
| Static checks | about 88 |
| `other` tests (unit suites, ingest integration, feed, console, schema regen) | 167 |
| `gradle-check` | 209 |
| Processor image (cached) | 3 |
| **Processor integration suite** | **1501** |
| Scans after it | 24 |

Lowest free + cache memory 1.8 GiB, swap used at most 0.2 GiB, CPU 46% idle on average.

Processor suite per test file, setup + call + teardown, in seconds:

| File | Seconds |
| --- | --- |
| `test_history_upkeep_integration.py` | 507 (134 setup, 368 call) |
| `test_history_coupling_integration.py` | 239 |
| `test_history_wipe_integration.py` | 213 |
| `test_history_restart_integration.py` | 170 |
| `test_history_integration.py` | 153 |
| `test_cleaning_integration.py` | 92 |
| `test_drop_metrics_integration.py` | 54 |
| `test_newer_schema_integration.py` | 46 |
| `test_spark_session_integration.py` | 24 |

## Tried, both reverted

One run each. A failed run ends a trial, since adoption needed two passing runs in a row.

| Trial | Wall time | Result |
| --- | --- | --- |
| `pytest-xdist==3.9.0`, `-n 2 --dist loadfile` on the processor suite | 1659 s (-17%) | **3 tests failed** |
| Processor part beside `other` then `java` (existing `--part` options, no code change) | 1789 s (-10%) | **1 test failed** |

**xdist.** The suite step took about 1177 s instead of 1501 s. Load peaked at 21 on 4 CPUs, available memory fell
to 0.78 GiB and free swap to 0.62 GiB. Failed:

- `test_a_topic_recreated_under_a_running_processor_is_archived_from_its_start`: the live query ended with
  Spark's `Python worker failed to connect back`.
- `test_a_batch_replayed_after_an_upkeep_run_adds_no_row`: the processor container had exited, 0 of 100 offsets
  archived.
- `test_one_upkeep_run_compacts_the_seven_days_up_to_its_date_and_tidies_both_tables`: `create_snapshots` failed
  with `Py4JJavaError: <exception str() failed>`.

**Side by side.** The processor suite passed but slowed from 1501 s to 1777 s, and the other two parts took about
690 s instead of about 490 s. `vitest` failed: `use-vehicle-stream.test.ts`, "closes the stream when the
component unmounts", `expected 1 to be +0` pending timers.

So the CPU that is idle on average is not spare when it matters: the Spark and vitest tests fail on timing once
something else runs next to them.

## Not tried

- Cheaper processor fixtures. Setup is small beside call time (upkeep: 134 s of 507 s), and sharing state between
  tests would change what they isolate.
- Running only `java` or only the static checks beside the processor suite. At most 209 s or 88 s (about 10% and
  4%) even with no slowdown, and it needs job control in `gate.fish`.
- Changing CLAUDE.md's "Closing a phase: everything once" so the release run on GitHub carries `--full`: the
  user's decision.

## Limits of these numbers

One run per configuration, so run-to-run spread is unknown. Other sessions were open on the machine, and another
agent was reading the tree. Logs and memory samples: `build/261220-gate-speed/` (git-ignored).
