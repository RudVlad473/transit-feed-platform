import { type ConsolePage } from "../../drivers/console-page";
import {
    createFreshVehicles,
    createPositionReport,
    createSentinelReports,
    createStopReport,
    getVehicleKey,
    SENTINEL_WAIT_SECONDS,
    type Vehicle,
} from "../../drivers/publish-scenario";
import { openConsole, publishAndWaitForTrail, waitForTrail } from "../../dsl/console";
import { expect, test } from "../../fixtures";

/*
 * The halt ring (D-05, D-06): from an Arrival until the Departure, or until a report more than 20 m from
 * where the Vehicle arrived. A step of 0.00005 degrees of latitude is about 6 m, one of 0.000225 about 25 m.
 */

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const STOP_ID = 1040129;

const readRingsOf = async (consolePage: ConsolePage, key: string) =>
    ((await consolePage.readHaltRings()) ?? []).filter((ring) => ring.key === key);

/** How long each ring of the vehicle lasts, to the millisecond the Event times carry. */
const readRingSeconds = async (consolePage: ConsolePage, key: string): Promise<number[]> => {
    const rings = await readRingsOf(consolePage, key);
    return rings.map((ring) => Math.round((ring.endSeconds - ring.startSeconds) * 1000) / 1000);
};

test("an arrival at a Stop shows a ring that the departure ends", async ({ consolePage }, testInfo) => {
    const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const messages = [
        createPositionReport("before", vehicle, 32, 60.17, 24.944),
        createStopReport(vehicle, "arrival", STOP_ID, 30, 60.17, 24.944),
        createPositionReport("standing-1", vehicle, 26, 60.17005, 24.944),
        createPositionReport("standing-2", vehicle, 20, 60.17002, 24.944),
        createPositionReport("standing-3", vehicle, 14, 60.17006, 24.944),
        createStopReport(vehicle, "departure", STOP_ID, 10, 60.17006, 24.944),
        ...createSentinelReports(sentinel),
    ];
    await openConsole(consolePage);

    await publishAndWaitForTrail(consolePage, testInfo, messages, sentinel);

    expect(await readRingSeconds(consolePage, getVehicleKey(vehicle)), "seconds of each ring").toEqual([20]);
});

test("a move of 25 m before any departure ends the ring", async ({ consolePage }, testInfo) => {
    const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const messages = [
        createPositionReport("before", vehicle, 32, 60.17, 24.944),
        createStopReport(vehicle, "arrival", STOP_ID, 30, 60.17, 24.944),
        createPositionReport("standing", vehicle, 26, 60.17005, 24.944),
        createPositionReport("gone", vehicle, 22, 60.170225, 24.944),
        ...createSentinelReports(sentinel),
    ];
    await openConsole(consolePage);

    await publishAndWaitForTrail(consolePage, testInfo, messages, sentinel);

    expect(await readRingSeconds(consolePage, getVehicleKey(vehicle)), "seconds of each ring").toEqual([8]);
});

test("a reload keeps the ring of a Vehicle still halted", async ({ consolePage }, testInfo) => {
    const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const messages = [
        createPositionReport("before", vehicle, 32, 60.17, 24.944),
        createStopReport(vehicle, "arrival", STOP_ID, 30, 60.17, 24.944),
        createPositionReport("standing", vehicle, 26, 60.17005, 24.944),
        /*
         * Not createSentinelReports: the backlog keeps a Vehicle's points at least 3 s apart, and the sentinel
         * has to have a trail of two points after the reload too.
         */
        createPositionReport("sentinel-1", sentinel, 4, 60.17, 24.946, SENTINEL_WAIT_SECONDS),
        createPositionReport("sentinel-2", sentinel, 0, 60.17045, 24.946),
    ];
    await openConsole(consolePage);
    await publishAndWaitForTrail(consolePage, testInfo, messages, sentinel);

    // A new load of the page: all it knows of the halt comes from the backlog.
    await openConsole(consolePage);
    await waitForTrail(consolePage, getVehicleKey(sentinel));

    const ends = (await readRingsOf(consolePage, getVehicleKey(vehicle))).map((ring) => ring.endSeconds);
    expect(ends, "one ring").toHaveLength(1);
    expect(ends[0], "the ring has no end yet").toBeGreaterThanOrEqual(1e9);
});
