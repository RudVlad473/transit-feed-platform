# Phase 06.1: found during execution, not fixed

## From plan 06.1-03

- **The history reader can answer a moment before it holds all of it.** `history_api.py` refuses only while
  `at > recorded_until`, and `read_history_moment` reads reports ingested up to `at + lookahead` (60 s), with the archive
  committing once a minute. Seen on nonprod 2026-12-26: an empty picture for a moment whose reports were published 9 s
  before. Server code, running in prod, so not changed by a console plan; see `06.1-DECISIONS.md`, "Needs the user's
  word". A browser case that publishes backdated reports and then asks for them hits it.

  Seen again in plan 06.1-08 (2026-12-26): `history-cursor.spec.ts`, "a past picture stands still while the Feed goes
  on", failed twice and passed on the third start. Both failed starts stepped back at :55 to :57 of a minute, so the
  archive committed seconds after the Vehicle began to report: the page's answer held one point of it, and the same
  `at` asked a minute later held 16. The passing start was begun at :40 of the minute. That the second of the minute
  decides it is read from these three runs, not from the archive's code. The case needs to wait for its reports to be
  archived, or the server fix.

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
