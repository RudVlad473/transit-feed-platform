import { expect, test } from "../../drivers/map-origin";
import { openConsole, waitForTrail } from "../../drivers/map-trails";
import {
    createFreshVehicles,
    createPositionReport,
    getVehicleKey,
    publishScenario,
    type ScenarioMessage,
    type Vehicle,
} from "../../drivers/publish-scenario";
import { expectNoViolations, locateBanner, waitForMap } from "../../dsl/accessibility";

// axe while the Feed reports, so the Staleness banner is down (VER-10).

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const FRESH_TIMEOUT_MS = 30_000;
// The Feed reports once a second for this long, so the banner stays down while axe reads the page.
const FRESH_SECONDS = 40;

test("axe finds no violation with the Staleness banner down", async ({ page }, testInfo) => {
    const [vehicle] = createFreshVehicles(1) as [Vehicle];
    const messages: ScenarioMessage[] = [];
    for (let second = 0; second <= FRESH_SECONDS; second += 1) {
        messages.push(
            createPositionReport(
                `r-${String(second)}`,
                vehicle,
                FRESH_SECONDS - second,
                60.17 + second * 0.00005,
                24.946,
                1,
            ),
        );
    }
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await openConsole(page);
    await waitForMap(page);
    const published = publishScenario(testInfo, { messages });
    await waitForTrail(page, getVehicleKey(vehicle));
    await expect(locateBanner(page)).toBeEmpty({ timeout: FRESH_TIMEOUT_MS });

    await expectNoViolations(page, testInfo, "axe-banner-down");

    await expect(locateBanner(page), "the banner was down for the whole scan").toBeEmpty();
    expect(pageErrors).toEqual([]);
    await published;
});
