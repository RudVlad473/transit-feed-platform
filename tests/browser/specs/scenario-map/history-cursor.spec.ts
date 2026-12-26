import { type ConsolePage } from "../../drivers/console/console-page";
import {
    createFreshVehicles,
    createPositionReport,
    createSentinelReports,
    getVehicleKey,
    publishScenario,
    type ScenarioMessage,
    type Vehicle,
} from "../../drivers/feed/publish-scenario";
import { openConsole, waitForTrail } from "../../dsl/console/console";
import { expect, test } from "../../fixtures";

/*
 * The time cursor: a step back shows the map as it was at that moment, taken from the history, and Back to live shows
 * it as it is now.
 */

test.describe.configure({ retries: 0 });

// The history archives once a minute and refuses a moment until it holds it; the console asks again every 5 s.
const PICTURE_TIMEOUT_MS = 90_000;

// Longer than the 10 s the case steps back, so nothing as new as the moment it asks for has been recorded.
const QUIET_SECONDS = 12;

/** The newest drawn point of the Vehicle, as `[longitude, latitude]`, or null while it has no trail. */
const readNewestPoint = async (consolePage: ConsolePage, key: string): Promise<[number, number] | null> => {
    const trails = (await consolePage.readTrails())?.filter((trail) => trail.key === key);
    return trails?.at(-1)?.path.at(-1) ?? null;
};

/*
 * A Vehicle that was about 40 s ago near 60.17 and is now about 220 m north of there. The moment 10 s before a step
 * lies between the two pairs of reports.
 */
const createMovedVehicleReports = (vehicle: Vehicle): ScenarioMessage[] => [
    createPositionReport("earlier-1", vehicle, 40, 60.17, 24.946),
    createPositionReport("earlier-2", vehicle, 36, 60.1704, 24.946),
    createPositionReport("later-1", vehicle, 4, 60.172, 24.946),
    createPositionReport("later-2", vehicle, 0, 60.1724, 24.946),
];

test("a step back shows where a Vehicle was at that moment, once the history has it, and Back to live where it is now", async ({
    consolePage,
}, testInfo) => {
    // Measured 24 s to 78 s on nonprod (2026-12-26): 12 s of quiet, then up to a minute until the archive commits.
    test.setTimeout(150_000);
    const [sentinel, moved] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const key = getVehicleKey(moved);
    await openConsole(consolePage);
    await publishScenario(testInfo, { messages: createSentinelReports(sentinel) });
    await waitForTrail(consolePage, getVehicleKey(sentinel));
    await expect
        .poll(() => consolePage.readSecondsSinceLastData(), { timeout: 30_000 })
        .toBeGreaterThanOrEqual(QUIET_SECONDS);

    const answered = consolePage.waitForAnsweredLookup(PICTURE_TIMEOUT_MS);
    // Nothing this new is recorded yet, so this moment is refused at first.
    await consolePage.pressTimeButton("Back 10 seconds");
    // Published after the step, so only a lookup asked again can answer with this Vehicle.
    await publishScenario(testInfo, { messages: createMovedVehicleReports(moved) });

    // Looked at after the answer: until then a map that stayed live could show the first place for a moment.
    await answered;
    await expect
        .poll(() => readNewestPoint(consolePage, key), { message: "the Vehicle where it was at the moment" })
        .toEqual([24.946, 60.1704]);
    await consolePage.pressTimeButton("Back to live");
    await expect.poll(() => readNewestPoint(consolePage, key)).toEqual([24.946, 60.1724]);
});
