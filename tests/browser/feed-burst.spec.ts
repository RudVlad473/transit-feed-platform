import { expect, test } from "@playwright/test";

import { readEndOffset, readKeys } from "./event-log";
import { openConsole, readMapTrails, waitForTrail } from "./map-trails";
import {
  createFreshVehicles,
  createPositionReport,
  createSentinelReports,
  getVehicleKey,
  publishScenario,
  type Vehicle,
} from "./publish-scenario";

// @emulator: needs test mode, where the ingest reads the test broker (scripts/cluster/run_stack_tests.fish).
// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

test("@emulator a burst with duplicates keeps every copy on the event log and one trail per identity", async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  const [a, b, sentinel] = createFreshVehicles(3) as [Vehicle, Vehicle, Vehicle];
  // Ten messages: four reports and two copies of A, three reports and one copy of B. A copy of a2
  // comes after the later a3, so it arrives older than what the page holds.
  const burst = [
    createPositionReport("a1", a, 6, 60.17, 24.94),
    { kind: "repeat" as const, repeats: "a1" },
    createPositionReport("b1", b, 4, 60.17, 24.942),
    createPositionReport("a2", a, 4, 60.17045, 24.94),
    createPositionReport("a3", a, 2, 60.1709, 24.94),
    { kind: "repeat" as const, repeats: "a2" },
    createPositionReport("b2", b, 2, 60.17045, 24.942),
    { kind: "repeat" as const, repeats: "b2" },
    createPositionReport("a4", a, 0, 60.17135, 24.94),
    createPositionReport("b3", b, 0, 60.1709, 24.942),
  ];
  await openConsole(page);
  const start = await readEndOffset();

  await publishScenario(testInfo, { messages: [...burst, ...createSentinelReports(sentinel)] });
  await waitForTrail(page, getVehicleKey(sentinel));

  const keys = await readKeys(start, await readEndOffset());
  const trails = (await readMapTrails(page)) ?? [];
  const trailsOfA = trails.filter((trail) => trail.key === getVehicleKey(a));
  const trailsOfB = trails.filter((trail) => trail.key === getVehicleKey(b));
  expect.soft(keys.filter((key) => key === getVehicleKey(a)), "log records of A").toHaveLength(6);
  expect.soft(keys.filter((key) => key === getVehicleKey(b)), "log records of B").toHaveLength(4);
  expect(trailsOfA, "trails of A").toHaveLength(1);
  expect(trailsOfB, "trails of B").toHaveLength(1);
  expect.soft(trailsOfA[0]?.path, "points of A").toHaveLength(4);
  expect.soft(trailsOfB[0]?.path, "points of B").toHaveLength(3);
});
