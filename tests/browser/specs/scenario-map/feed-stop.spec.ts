import { type ConsolePage } from "../../drivers/console/console-page";
import {
    createFreshVehicles,
    createPositionReport,
    createSentinelReports,
    createStopReport,
    getVehicleKey,
    SENTINEL_WAIT_SECONDS,
    type Vehicle,
} from "../../drivers/feed/publish-scenario";
import { type DrawnHaltRing, type DrawnTrail } from "../../drivers/map/map-trails";
import { openConsole, publishAndWaitForTrail, waitForTrail } from "../../dsl/console/console";
import { expect, test } from "../../fixtures";

/*
 * The halt ring: from an Arrival until the Departure, or until a report more than 20 m from
 * where the Vehicle arrived. A step of 0.00005 degrees of latitude is about 6 m, one of 0.000225 about 25 m.
 */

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

/** The great-circle distance in metres between two `[longitude, latitude]` points, by the haversine formula. */
const measureMeters = (
    [longitudeA, latitudeA]: [number, number],
    [longitudeB, latitudeB]: [number, number],
): number => {
    const EARTH_RADIUS_METERS = 6_371_000;
    const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;
    const halfLatitude = toRadians(latitudeB - latitudeA) / 2;
    const halfLongitude = toRadians(longitudeB - longitudeA) / 2;
    const chord =
        Math.sin(halfLatitude) ** 2 +
        Math.cos(toRadians(latitudeA)) * Math.cos(toRadians(latitudeB)) * Math.sin(halfLongitude) ** 2;
    return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(chord));
};

test("while a ring is shown, every drawn point of its Vehicle inside the ring's span lies within 20 m of it", async ({
    consolePage,
}, testInfo) => {
    const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const messages = [
        createPositionReport("before", vehicle, 34, 60.17, 24.944),
        createStopReport(vehicle, "arrival", STOP_ID, 30, 60.17, 24.944),
        // About 6 m, 2 m and 7 m from the arrival, then 25 m.
        createPositionReport("standing-1", vehicle, 26, 60.17005, 24.944),
        createPositionReport("standing-2", vehicle, 22, 60.17002, 24.944),
        createPositionReport("standing-3", vehicle, 18, 60.17006, 24.944),
        createPositionReport("gone", vehicle, 14, 60.170225, 24.944),
        ...createSentinelReports(sentinel),
    ];
    await openConsole(consolePage);

    await publishAndWaitForTrail(consolePage, testInfo, messages, sentinel);

    const rings = await readRingsOf(consolePage, getVehicleKey(vehicle));
    const trails = ((await consolePage.readTrails()) ?? []).filter((drawn) => drawn.key === getVehicleKey(vehicle));
    expect(rings, "one ring").toHaveLength(1);
    expect(trails, "one trail").toHaveLength(1);
    const [ring] = rings as [DrawnHaltRing];
    const [trail] = trails as [DrawnTrail];
    const distances = trail.eventSeconds.flatMap((seconds, index) => {
        const point = trail.path[index];
        return point && seconds >= ring.startSeconds && seconds < ring.endSeconds
            ? [measureMeters(point, ring.position)]
            : [];
    });
    // The arrival is a Stop report, which the trail does not draw as a point.
    expect(distances, "one distance for each of the three standing reports").toHaveLength(3);
    expect(
        distances.filter((meters) => meters > 20),
        "distances beyond 20 m",
    ).toEqual([]);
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

const readPastHaltsOf = async (consolePage: ConsolePage, key: string) =>
    ((await consolePage.readPastHaltRings()) ?? []).filter((ring) => ring.key === key);

const toMilliseconds = (seconds: number): number => Math.round(seconds * 1000) / 1000;

test("after a departure the Vehicle has a past halt at the arrival's position, ended at the departure's time", async ({
    consolePage,
}, testInfo) => {
    const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const key = getVehicleKey(vehicle);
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

    // The trail's first point is the report 32 s before the start, so the halt runs from 2 s to 22 s after it.
    const origin = (await consolePage.readTrails())?.find((trail) => trail.key === key)?.eventSeconds[0] ?? Number.NaN;
    const halts = (await readPastHaltsOf(consolePage, key)).map((ring) => ({
        position: ring.position,
        start: toMilliseconds(ring.startSeconds - origin),
        end: toMilliseconds(ring.endSeconds - origin),
    }));
    expect(halts).toEqual([{ position: [24.944, 60.17], start: 2, end: 22 }]);
});

test("the trail slider at 10 s leaves out a past halt that ended 30 s ago", async ({ consolePage }, testInfo) => {
    const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const key = getVehicleKey(vehicle);
    const messages = [
        createPositionReport("before", vehicle, 52, 60.17, 24.944),
        createStopReport(vehicle, "arrival", STOP_ID, 50, 60.17, 24.944),
        createPositionReport("standing-1", vehicle, 46, 60.17005, 24.944),
        createPositionReport("standing-2", vehicle, 40, 60.17002, 24.944),
        createPositionReport("standing-3", vehicle, 34, 60.17006, 24.944),
        createStopReport(vehicle, "departure", STOP_ID, 30, 60.17006, 24.944),
        ...createSentinelReports(sentinel),
    ];
    await openConsole(consolePage);
    await publishAndWaitForTrail(consolePage, testInfo, messages, sentinel);
    const [halt] = (await readPastHaltsOf(consolePage, key)) as [DrawnHaltRing];
    const from = (await consolePage.readPastHaltSpan())?.[0] ?? Number.POSITIVE_INFINITY;
    expect(halt.endSeconds, "shown at the longest trail").toBeGreaterThan(from);

    await consolePage.setTrailSeconds(10);

    await expect
        .poll(async () => (await consolePage.readPastHaltSpan())?.[0], { message: "the oldest end shown" })
        .toBeGreaterThan(halt.endSeconds);
});

test("a reload keeps the past halt, which then comes from the backlog", async ({ consolePage }, testInfo) => {
    const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const key = getVehicleKey(vehicle);
    const messages = [
        createPositionReport("before", vehicle, 32, 60.17, 24.944),
        createStopReport(vehicle, "arrival", STOP_ID, 30, 60.17, 24.944),
        createPositionReport("standing", vehicle, 26, 60.17005, 24.944),
        createStopReport(vehicle, "departure", STOP_ID, 22, 60.17005, 24.944),
        createPositionReport("gone", vehicle, 18, 60.170225, 24.944),
        // As in the reload case above: the backlog keeps a Vehicle's points at least 3 s apart.
        createPositionReport("sentinel-1", sentinel, 4, 60.17, 24.946, SENTINEL_WAIT_SECONDS),
        createPositionReport("sentinel-2", sentinel, 0, 60.17045, 24.946),
    ];
    await openConsole(consolePage);
    await publishAndWaitForTrail(consolePage, testInfo, messages, sentinel);

    await openConsole(consolePage);
    await waitForTrail(consolePage, getVehicleKey(sentinel));

    const halts = (await readPastHaltsOf(consolePage, key)).map((ring) => ({
        position: ring.position,
        seconds: toMilliseconds(ring.endSeconds - ring.startSeconds),
    }));
    expect(halts).toEqual([{ position: [24.944, 60.17], seconds: 8 }]);
});
