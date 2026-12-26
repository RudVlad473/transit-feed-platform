import { setTimeout } from "node:timers/promises";

import { type ConsolePage } from "../../drivers/console/console-page";
import {
    createFreshVehicles,
    createPositionReport,
    createSentinelReports,
    createStopReport,
    getVehicleKey,
    publishScenario,
    type ScenarioMessage,
    type Vehicle,
} from "../../drivers/feed/publish-scenario";
import { openConsole, STALE_TEXT, waitForTrail } from "../../dsl/console/console";
import { QUIET_TIMEOUT_MS } from "../../dsl/console/staleness-waits";
import { createReportsEverySecond } from "../../dsl/feed/moving-vehicle";
import { expect, test } from "../../fixtures";

/*
 * The time cursor: a step back shows the map as it was at that moment, taken from the history, and Back to live shows
 * it as it is now.
 */

test.describe.configure({ retries: 0 });

/*
 * The history refuses a moment until it has archived the 60 s of reports after it. console-server may answer sooner,
 * once it holds a report as new as the moment: up to 85 s after the step here. The console asks again every 5 s.
 */
const PICTURE_TIMEOUT_MS = 120_000;

const NO_LATENCY = "Latency applies to the live view only.";

// Longer than the 10 s the case steps back, so nothing as new as the moment it asks for has been recorded.
const QUIET_SECONDS = 12;

const STOP_ID = 1040129;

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

/*
 * A Vehicle that halted about 36 s to 24 s ago, then moved north and went on. The moment 10 s before a step is
 * after the departure and before the last two reports.
 */
const createHaltedVehicleReports = (vehicle: Vehicle): ScenarioMessage[] => [
    createPositionReport("earlier", vehicle, 40, 60.17, 24.946),
    createStopReport(vehicle, "arrival", STOP_ID, 36, 60.1702, 24.946),
    createPositionReport("standing-1", vehicle, 32, 60.17022, 24.946),
    createPositionReport("standing-2", vehicle, 28, 60.17018, 24.946),
    createStopReport(vehicle, "departure", STOP_ID, 24, 60.1702, 24.946),
    createPositionReport("gone", vehicle, 20, 60.1706, 24.946),
    createPositionReport("later-1", vehicle, 4, 60.172, 24.946),
    createPositionReport("later-2", vehicle, 0, 60.1724, 24.946),
];

const HELSINKI = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
});

/** The Helsinki date, `2026-12-11`, and time, `14:32:07`, of an instant. */
const toHelsinki = (atMs: number) => {
    const [date = "", time = ""] = HELSINKI.format(atMs).split(", ");
    return { date, time };
};

/** How "Go to" names the day of a moment of the last seconds: just after midnight it is yesterday's. */
const describeDay = (atMs: number): string =>
    toHelsinki(atMs).date === toHelsinki(Date.now()).date ? "Today" : "Yesterday";

/** The seconds from the earlier time of day to the later one, `HH:MM:SS` at the end of each text. */
const countSecondsBetween = (earlier: string, later: string): number => {
    const toSeconds = (text: string) =>
        text
            .slice(-8)
            .split(":")
            .reduce((sum, part) => sum * 60 + Number(part), 0);
    return (toSeconds(later) - toSeconds(earlier) + 86_400) % 86_400;
};

// Long enough that steps of 10 s land well inside it.
const SHORTEST_GAP_MS = 90_000;

/** The presses of the back buttons that move a live cursor to the moment, to within 10 s. */
const createStepsBackTo = (momentMs: number): string[] => {
    const secondsBack = Math.floor((Date.now() - momentMs) / 1000);
    return [
        ...Array<string>(Math.floor(secondsBack / 3600)).fill("Back 1 hour"),
        ...Array<string>(Math.floor((secondsBack % 3600) / 60)).fill("Back 1 minute"),
        ...Array<string>(Math.floor((secondsBack % 60) / 10)).fill("Back 10 seconds"),
    ];
};

/** Waits until the Feed has been quiet long enough for a moment 10 s back to be newer than anything recorded. */
const waitForQuiet = async (consolePage: ConsolePage): Promise<void> => {
    await expect
        .poll(() => consolePage.readSecondsSinceLastData(), { timeout: 30_000 })
        .toBeGreaterThanOrEqual(QUIET_SECONDS);
};

test("a past picture stands still while the Feed goes on, and Back to live catches up", async ({
    consolePage,
}, testInfo) => {
    // Measured 1.9 min on nonprod (2026-12-26): the quiet, then the 90 s the Vehicle reports for, awaited at the end.
    test.setTimeout(180_000);
    const [sentinel, moving] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const key = getVehicleKey(moving);
    await openConsole(consolePage);
    await publishScenario(testInfo, { messages: createSentinelReports(sentinel) });
    await waitForTrail(consolePage, getVehicleKey(sentinel));
    await waitForQuiet(consolePage);
    const answered = consolePage.waitForAnsweredLookup(PICTURE_TIMEOUT_MS);
    await consolePage.pressTimeButton("Back 10 seconds");
    // Its Event times start 90 s before now, so the past picture holds it; it goes on reporting all the while.
    const published = publishScenario(testInfo, { messages: createReportsEverySecond(moving, 90) });
    await answered;
    await expect.poll(() => readNewestPoint(consolePage, key)).not.toBeNull();

    const shown = await consolePage.readTrails();
    // Reports arrive once a second, so a map that stayed live would have drawn several more meanwhile.
    await setTimeout(5000);
    const shownLater = await consolePage.readTrails();

    expect(shownLater).toEqual(shown);
    // Those reports are not on screen, so the meter states no latency for them.
    await expect(consolePage.latencyMeter).toHaveText(NO_LATENCY);
    const pastLatitude = (await readNewestPoint(consolePage, key))?.[1] ?? Number.POSITIVE_INFINITY;
    await consolePage.pressTimeButton("Back to live");
    // The Vehicle moves north.
    await expect.poll(async () => (await readNewestPoint(consolePage, key))?.[1] ?? 0).toBeGreaterThan(pastLatitude);
    await published;
});

test("the Staleness banner is down in a past view and up again after Back to live", async ({ consolePage }) => {
    await openConsole(consolePage);
    await expect(consolePage.banner).toHaveText(STALE_TEXT, { timeout: QUIET_TIMEOUT_MS });

    await consolePage.pressTimeButton("Back 10 seconds");

    await expect(consolePage.banner).toHaveText("");
    await consolePage.pressTimeButton("Back to live");
    await expect(consolePage.banner).toHaveText(STALE_TEXT);
});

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
    await waitForQuiet(consolePage);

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

test("a past view of a moment after a departure shows the past halt", async ({ consolePage }, testInfo) => {
    // As the step-back case: 12 s of quiet, then up to a minute until the archive commits.
    test.setTimeout(150_000);
    const [sentinel, halted] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const key = getVehicleKey(halted);
    await openConsole(consolePage);
    await publishScenario(testInfo, { messages: createSentinelReports(sentinel) });
    await waitForTrail(consolePage, getVehicleKey(sentinel));
    await waitForQuiet(consolePage);

    const answered = consolePage.waitForAnsweredLookup(PICTURE_TIMEOUT_MS);
    await consolePage.pressTimeButton("Back 10 seconds");
    await publishScenario(testInfo, { messages: createHaltedVehicleReports(halted) });

    await answered;
    // The newest point shows that the map draws the past moment: live, the Vehicle is farther north.
    await expect
        .poll(async () => ({
            newestPoint: await readNewestPoint(consolePage, key),
            pastHalts: ((await consolePage.readPastHaltRings()) ?? [])
                .filter((ring) => ring.key === key)
                .map((ring) => ({
                    position: ring.position,
                    seconds: Math.round(ring.endSeconds - ring.startSeconds),
                })),
        }))
        .toEqual({ newestPoint: [24.946, 60.1706], pastHalts: [{ position: [24.946, 60.1702], seconds: 12 }] });
});

test("a moment in a Recording gap shows an empty map, and no lookup is sent for it", async ({
    consolePage,
}, testInfo) => {
    // The newest one, which takes the fewest presses to reach; nonprod's quiet test broker leaves many.
    const gap = await consolePage.fetchNewestRecordingGap(SHORTEST_GAP_MS);
    const [sentinel] = createFreshVehicles(1) as [Vehicle];
    const lookupMoments = consolePage.collectLookupMoments();
    const historyRead = consolePage.waitForRecordingHistory(PICTURE_TIMEOUT_MS);
    await openConsole(consolePage);
    await historyRead;
    await publishScenario(testInfo, { messages: createSentinelReports(sentinel) });
    await waitForTrail(consolePage, getVehicleKey(sentinel));

    for (const name of createStepsBackTo((gap.startMs + gap.endMs) / 2)) {
        await consolePage.pressTimeButton(name);
    }

    await expect.poll(() => consolePage.readTrails()).toEqual([]);
    // Well over the 250 ms a selection stands still before it is asked.
    await consolePage.observeFor(2000);
    expect(lookupMoments.filter((atMs) => atMs > gap.startMs && atMs < gap.endMs)).toEqual([]);
});

test("the keyboard alone takes the map an hour back and returns it to live", async ({ consolePage }, testInfo) => {
    const [sentinel] = createFreshVehicles(1) as [Vehicle];
    const key = getVehicleKey(sentinel);
    await openConsole(consolePage);
    await publishScenario(testInfo, { messages: createSentinelReports(sentinel) });
    await waitForTrail(consolePage, key);
    await consolePage.tabToTimeTrack();
    const present = await consolePage.readTimeReadout();

    await consolePage.pressKey("PageDown");

    // The Vehicle reported only just now, so no moment of an hour ago holds it, recorded or not.
    await expect.poll(() => readNewestPoint(consolePage, key)).toBeNull();
    const past = await consolePage.readTimeReadout();
    // An hour, less the seconds between the reading of the present and the key.
    expect(countSecondsBetween(past, present)).toBeGreaterThanOrEqual(3590);
    expect(countSecondsBetween(past, present)).toBeLessThanOrEqual(3600);
    // A live readout runs; a past one stands.
    await consolePage.observeFor(2000);
    expect(await consolePage.readTimeReadout()).toEqual(past);
    await consolePage.pressKey("End");
    await expect.poll(() => readNewestPoint(consolePage, key)).not.toBeNull();
});

test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("Go to takes the map to the day and time asked for", async ({ consolePage }, testInfo) => {
        // As the step-back case: 12 s of quiet, then up to a minute until the archive commits.
        test.setTimeout(150_000);
        const [sentinel, moved] = createFreshVehicles(2) as [Vehicle, Vehicle];
        const key = getVehicleKey(moved);
        await openConsole(consolePage);
        await publishScenario(testInfo, { messages: createSentinelReports(sentinel) });
        await waitForTrail(consolePage, getVehicleKey(sentinel));
        await waitForQuiet(consolePage);
        const momentMs = Date.now() - 10_000;

        const answered = consolePage.waitForAnsweredLookup(PICTURE_TIMEOUT_MS);
        await consolePage.goTo(describeDay(momentMs), toHelsinki(momentMs).time);
        await publishScenario(testInfo, { messages: createMovedVehicleReports(moved) });

        await answered;
        await expect
            .poll(() => readNewestPoint(consolePage, key), { message: "the Vehicle where it was at the moment" })
            .toEqual([24.946, 60.1704]);
    });
});
