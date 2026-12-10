import { type Page } from "@playwright/test";

import { expect, test } from "../../drivers/map-origin";
import { openConsole, readMapTrails, waitForTrail } from "../../drivers/map-trails";
import {
    createFreshVehicles,
    createPositionReport,
    createSentinelReports,
    getVehicleKey,
    publishScenario,
    type ScenarioMessage,
    SENTINEL_WAIT_SECONDS,
    type Vehicle,
} from "../../drivers/publish-scenario";

/*
 * What the page does when data stops (SERVE-06 to SERVE-08, D-08): the Staleness banner after more than
 * 10 s by Ingest time, and a Vehicle off the map once it is more than 30 s behind the newest one.
 */

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const STALE_TEXT = "Data is stale: the map shows the last positions";
const LABEL = /^Last data (\d+) s ago$/;
// Stops a wait that would never end; each is longer than the quiet its test waits out.
const QUIET_TIMEOUT_MS = 90_000;
const FRESH_TIMEOUT_MS = 30_000;
// One degree of latitude is about 111 km, so a step a second is about 6 m/s.
const STEP_DEGREES = 0.00005;

// The trail slider's <output> has the status role too; its text is the trail's seconds.
const locateBanner = (page: Page) => page.getByRole("status").filter({ hasNotText: /^\d+ s$/ });

const readLabelSeconds = async (page: Page): Promise<number> => {
    const text = await page.getByText(LABEL).textContent();
    return Number(LABEL.exec(text ?? "")?.[1]);
};

const readTrailKeys = async (page: Page): Promise<string[]> =>
    ((await readMapTrails(page)) ?? []).map((trail) => trail.key);

test("the banner goes up after more than 10 s without data and the label counts the seconds", async ({
    page,
}, testInfo) => {
    const [first, second] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const banner = locateBanner(page);
    await openConsole(page);
    await publishScenario(testInfo, { messages: createSentinelReports(first) });
    await waitForTrail(page, getVehicleKey(first));

    await expect(banner).toHaveText(STALE_TEXT, { timeout: QUIET_TIMEOUT_MS });
    await expect.poll(() => readLabelSeconds(page), { timeout: QUIET_TIMEOUT_MS }).toBeGreaterThan(10);

    await publishScenario(testInfo, { messages: createSentinelReports(second) });

    await expect(banner).toBeEmpty({ timeout: FRESH_TIMEOUT_MS });
});

test("a Vehicle repeating a frozen report leaves the map while another keeps reporting", async ({ page }, testInfo) => {
    const [frozen, moving] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const seconds = 40;
    const messages: ScenarioMessage[] = [
        createPositionReport("frozen-1", frozen, seconds + 4, 60.17, 24.944),
        createPositionReport("frozen-2", frozen, seconds, 60.1702, 24.944),
    ];
    for (let second = 0; second <= seconds; second += 1) {
        messages.push(
            createPositionReport(
                `moving-${String(second)}`,
                moving,
                seconds - second,
                60.17 + second * STEP_DEGREES,
                24.946,
                1,
            ),
            { kind: "repeat", repeats: "frozen-2" },
        );
    }
    await openConsole(page);

    const published = publishScenario(testInfo, { messages });
    // The trail has to be there first, or its absence at the end would prove nothing.
    await waitForTrail(page, getVehicleKey(frozen));
    await published;

    await expect.poll(() => readTrailKeys(page), { timeout: FRESH_TIMEOUT_MS }).not.toContain(getVehicleKey(frozen));
    expect(await readTrailKeys(page), "the Vehicle that kept reporting").toContain(getVehicleKey(moving));
});

test("when the whole Feed stops the map keeps the last picture", async ({ page }, testInfo) => {
    const [one, other] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const messages = [
        createPositionReport("one-1", one, 4, 60.17, 24.944, SENTINEL_WAIT_SECONDS),
        createPositionReport("other-1", other, 4, 60.17, 24.946),
        createPositionReport("one-2", one, 0, 60.17045, 24.944),
        createPositionReport("other-2", other, 0, 60.17045, 24.946),
    ];
    await openConsole(page);
    await publishScenario(testInfo, { messages });
    await waitForTrail(page, getVehicleKey(one));
    await waitForTrail(page, getVehicleKey(other));

    // Longer than the 30 s age limit, measured by the page's own label.
    await expect.poll(() => readLabelSeconds(page), { timeout: QUIET_TIMEOUT_MS }).toBeGreaterThan(35);

    expect(await readTrailKeys(page)).toEqual(expect.arrayContaining([getVehicleKey(one), getVehicleKey(other)]));
    await expect(locateBanner(page)).toHaveText(STALE_TEXT);
});
