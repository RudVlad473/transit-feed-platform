# Phase 06.1: found during execution, not fixed

## From plan 06.1-01

- **An order-dependent unit test of the console client fails now and then.**
  `src/entities/vehicle/api/use-vehicle-stream.test.ts`, "closes the stream when the component unmounts":
  `expect(vi.getTimerCount()).toBe(0)` got 1. 1 of 30 runs of the file failed on 2026-12-26. It repeats every time
  with the order of that run: `pnpm exec vitest run --project unit src/entities/vehicle/api/use-vehicle-stream.test.ts
  --sequence.seed=1798257577592`. The file and the code under it were not changed by the plan (last commit
  `ff5524da`). It can fail the gate's `vitest` step at random.
- **A story run can time out on a loaded machine.** Once in six runs of the client's suite, while `mise run gate:scan`
  ran beside it, Storybook's test frame "did not become ready within 60000ms". No story failed.
