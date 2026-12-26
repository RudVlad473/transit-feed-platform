import { type ConsolePage } from "../../drivers/console/console-page";
import {
    createFreshVehicles,
    createPositionReport,
    getVehicleKey,
    publishScenario,
    type ScenarioMessage,
    type Vehicle,
} from "../../drivers/feed/publish-scenario";
import { openConsole } from "../../dsl/console/console";
import { expect, test } from "../../fixtures";

/*
 * The time cursor: a step back shows the map as it was at that moment, taken from the history, and Back to live shows
 * it as it is now.
 */

test.describe.configure({ retries: 0 });

/*
 * A past moment the server's buffer does not hold is asked of the history, which refuses it until the archive has
 * it, about a minute after the report.
 */
const PICTURE_TIMEOUT_MS = 100_000;

/** The newest drawn point of the Vehicle, as `[longitude, latitude]`, or null while it has no trail. */
const readNewestPoint = async (consolePage: ConsolePage, key: string): Promise<[number, number] | null> => {
    const trails = (await consolePage.readTrails())?.filter((trail) => trail.key === key);
    return trails?.at(-1)?.path.at(-1) ?? null;
};

/*
 * The Vehicle reports from one place until 8 s before the publish start and from a place about 110 m north after it,
 * all published at once. Three steps of 10 s back from a present that is at most 26 s after the publish start land
 * between 60 s and 4 s before that start, where its newest report is one of the first place.
 */
const createMovedVehicleReports = (vehicle: Vehicle): ScenarioMessage[] =>
    Array.from({ length: 16 }, (_, report) => {
        const secondsBeforeStart = 60 - 4 * report;
        return createPositionReport(
            `report-${String(report)}`,
            vehicle,
            secondsBeforeStart,
            secondsBeforeStart >= 8 ? 60.17 : 60.171,
            24.946,
        );
    });

test("a step back shows where a Vehicle was at that moment and Back to live where it is now", async ({
    consolePage,
}, testInfo) => {
    // Measured 21.8 s on nonprod (2026-12-26), 16 s of it the wait for the picture; the history can take a minute.
    test.setTimeout(150_000);
    const [vehicle] = createFreshVehicles(1) as [Vehicle];
    const key = getVehicleKey(vehicle);
    await openConsole(consolePage);
    await publishScenario(testInfo, { messages: createMovedVehicleReports(vehicle) });
    await expect.poll(() => readNewestPoint(consolePage, key), { timeout: 30_000 }).toEqual([24.946, 60.171]);

    await consolePage.pressTimeButton("Back 10 seconds");
    await consolePage.pressTimeButton("Back 10 seconds");
    await consolePage.pressTimeButton("Back 10 seconds");

    await expect
        .poll(() => readNewestPoint(consolePage, key), {
            message: "the Vehicle where it was 30 s before the present",
            timeout: PICTURE_TIMEOUT_MS,
        })
        .toEqual([24.946, 60.17]);
    await consolePage.pressTimeButton("Back to live");
    await expect.poll(() => readNewestPoint(consolePage, key)).toEqual([24.946, 60.171]);
});
