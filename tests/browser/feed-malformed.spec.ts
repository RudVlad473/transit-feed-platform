import { expect, test } from "@playwright/test";

import { readEndOffset, readKeys } from "./event-log";
import { openConsole, waitForTrail } from "./map-trails";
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

test("@emulator three malformed messages before a valid report leave one record of the vehicle on the event log", async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
  const report = '{"VP":{"tst":"2026-12-03T12:00:00.000Z","lat":60.17,"long":24.944}}';
  const malformed = ["", report.slice(0, report.length / 2), report.replace('"VP"', '"ARR"')];
  const messages = [
    ...malformed.map((payload) => ({ kind: "raw" as const, vehicle, payload })),
    createPositionReport("valid", vehicle, 4, 60.17, 24.944),
    ...createSentinelReports(sentinel),
  ];
  await openConsole(page);
  const start = await readEndOffset();

  await publishScenario(testInfo, { messages });
  await waitForTrail(page, getVehicleKey(sentinel));

  const keys = await readKeys(start, await readEndOffset());
  expect(keys.filter((key) => key === getVehicleKey(vehicle)), "log records of the vehicle").toHaveLength(1);
});
