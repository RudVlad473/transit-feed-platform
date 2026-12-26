# Phase 06.1: found during execution, not fixed

## From plan 06.1-03

- **One unidentified failure of the client's suite** (2026-12-26): 1 test of 347 failed in 1 of 26 runs, straight
  after a commit hook's gate on the same machine. The run's log was not kept, so the test is not known; 25 later runs
  passed. Until it is named it may be in the files this plan added.

## From plan 06.1-01

- **An order-dependent unit test of the console client fails now and then.**
  `src/entities/vehicle/api/use-vehicle-stream.test.ts`, "closes the stream when the component unmounts":
  `expect(vi.getTimerCount()).toBe(0)` got 1. 1 of 30 runs of the file failed on 2026-12-26. It repeats every time
  with the order of that run: `pnpm exec vitest run --project unit src/entities/vehicle/api/use-vehicle-stream.test.ts
  --sequence.seed=1798257577592`. The file and the code under it were not changed by the plan (last commit
  `ff5524da`). It can fail the gate's `vitest` step at random.
- **A story run can time out on a loaded machine.** Once in six runs of the client's suite, while `mise run gate:scan`
  ran beside it, Storybook's test frame "did not become ready within 60000ms". No story failed.

## From plan 06.1-04

- **The ingest can restart once after a burst on the test broker** (nonprod, 2026-12-26). The producer serves delivery
  reports only inside `produce()` (`poll(0)` in `shared/libs/event-log/python/src/event_log_client/producer.py`), so when
  messages stop the last reports can stay unread. `HealthState` then counts a message as waiting, and after
  `LIVENESS_TIMEOUT` (120 s) and three probes the pod is restarted. Seen once, about 3 minutes after a replay of 600
  messages a second was stopped: liveness answered 503, exit 0. A live feed does not pause, and prod was not looked at.
  A fix is to poll the producer on a timer as well; the plan changed no ingest code.

## From closing the review findings

- **A browser case fails when it runs first after a deploy** (2026-12-26). `history-states.spec.ts`, "a moment not
  recorded yet says so, and its picture comes with nothing pressed": `console-server` had restarted 42 s earlier with
  no history to replay, so its buffer did not reach 180 s behind the moment, and `history-reader` needs a report
  ingested 60 s after it, which the case does not publish. Every lookup got 503 for 120 s. The same case passed in
  28 s a few minutes later, and passed before when other cases ran ahead of it. The case depends on a buffer that
  something else has filled.
