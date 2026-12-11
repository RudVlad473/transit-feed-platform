import { type ConsolePage } from "../../drivers/console/console-page";
import {
    createFreshVehicles,
    createPositionReport,
    createSentinelReports,
    getVehicleKey,
    publishScenario,
    type ScenarioMessage,
    SENTINEL_WAIT_SECONDS,
    type Vehicle,
} from "../../drivers/feed/publish-scenario";
import {
    openConsole,
    publishAndWaitForTrail,
    STALE_TEXT,
    startPublishingAndWaitForTrail,
    waitForTrail,
} from "../../dsl/console/console";
import { FRESH_TIMEOUT_MS, QUIET_TIMEOUT_MS } from "../../dsl/console/staleness-waits";
import { createReportsEverySecond } from "../../dsl/feed/moving-vehicle";
import { expect, test } from "../../fixtures";

/*
 * What the page does when data stops: the Staleness banner after more than 10 s by Ingest time, and a
 * Vehicle off the map once it is more than 30 s behind the newest one.
 */

test.describe.configure({ retries: 0 });

const readTrailKeys = async (consolePage: ConsolePage): Promise<string[]> =>
    ((await consolePage.readTrails()) ?? []).map((trail) => trail.key);

test("the banner goes up after more than 10 s without data and the label counts the seconds", async ({
    consolePage,
}, testInfo) => {
    const [first] = createFreshVehicles(1) as [Vehicle];
    await openConsole(consolePage);
    await publishAndWaitForTrail(consolePage, testInfo, createSentinelReports(first), first);

    await expect(consolePage.banner).toHaveText(STALE_TEXT, { timeout: QUIET_TIMEOUT_MS });
    await expect.poll(() => consolePage.readSecondsSinceLastData(), { timeout: QUIET_TIMEOUT_MS }).toBeGreaterThan(10);
});

test("the banner goes down when a Vehicle reports again after it went up", async ({ consolePage }, testInfo) => {
    const [first, second] = createFreshVehicles(2) as [Vehicle, Vehicle];
    await openConsole(consolePage);
    await publishAndWaitForTrail(consolePage, testInfo, createSentinelReports(first), first);
    await expect(consolePage.banner, "the banner went up first").toHaveText(STALE_TEXT, { timeout: QUIET_TIMEOUT_MS });

    await publishScenario(testInfo, { messages: createSentinelReports(second) });

    await expect(consolePage.banner).toBeEmpty({ timeout: FRESH_TIMEOUT_MS });
});

test("a Vehicle repeating a frozen report leaves the map while another keeps reporting", async ({
    consolePage,
}, testInfo) => {
    const [frozen, moving] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const seconds = 40;
    const messages: ScenarioMessage[] = [
        createPositionReport("frozen-1", frozen, seconds + 4, 60.17, 24.944),
        createPositionReport("frozen-2", frozen, seconds, 60.1702, 24.944),
        // After each report of the moving Vehicle, the frozen one sends its last report again.
        ...createReportsEverySecond(moving, seconds).flatMap((report): ScenarioMessage[] => [
            report,
            { kind: "repeat", repeats: "frozen-2" },
        ]),
    ];
    await openConsole(consolePage);

    // The trail has to be there first, or its absence at the end would prove nothing.
    const { published } = await startPublishingAndWaitForTrail(consolePage, testInfo, messages, frozen);
    await published;

    await expect
        .poll(() => readTrailKeys(consolePage), { timeout: FRESH_TIMEOUT_MS })
        .not.toContain(getVehicleKey(frozen));
    expect(await readTrailKeys(consolePage), "the Vehicle that kept reporting").toContain(getVehicleKey(moving));
});

test("when the whole Feed stops the map keeps the last picture", async ({ consolePage }, testInfo) => {
    const [one, other] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const messages = [
        createPositionReport("one-1", one, 4, 60.17, 24.944, SENTINEL_WAIT_SECONDS),
        createPositionReport("other-1", other, 4, 60.17, 24.946),
        createPositionReport("one-2", one, 0, 60.17045, 24.944),
        createPositionReport("other-2", other, 0, 60.17045, 24.946),
    ];
    await openConsole(consolePage);
    await publishAndWaitForTrail(consolePage, testInfo, messages, one);
    await waitForTrail(consolePage, getVehicleKey(other));

    // Longer than the 30 s age limit, measured by the page's own label.
    await expect.poll(() => consolePage.readSecondsSinceLastData(), { timeout: QUIET_TIMEOUT_MS }).toBeGreaterThan(35);

    expect(await readTrailKeys(consolePage)).toEqual(
        expect.arrayContaining([getVehicleKey(one), getVehicleKey(other)]),
    );
    await expect(consolePage.banner).toHaveText(STALE_TEXT);
});
