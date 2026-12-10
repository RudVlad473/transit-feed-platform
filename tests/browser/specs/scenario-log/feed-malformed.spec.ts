import { RAW_TOPIC } from "../../drivers/event-log";
import {
    createFreshVehicles,
    createPositionReport,
    createSentinelReports,
    getVehicleKey,
    type Vehicle,
} from "../../drivers/publish-scenario";
import { openConsole, publishAndWaitForTrail } from "../../dsl/console";
import { watchLoggedKeys } from "../../dsl/logged-keys";
import { expect, test } from "../../fixtures";

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

test("three malformed messages before a valid report leave one record of the vehicle on the event log", async ({
    consolePage,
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
    await openConsole(consolePage);
    const readRawKeys = await watchLoggedKeys(RAW_TOPIC);

    await publishAndWaitForTrail(consolePage, testInfo, messages, sentinel);

    const keys = await readRawKeys();
    expect(
        keys.filter((key) => key === getVehicleKey(vehicle)),
        "log records of the vehicle",
    ).toHaveLength(1);
});
