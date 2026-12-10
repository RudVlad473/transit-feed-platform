import {
    createFreshVehicles,
    createPositionReport,
    getVehicleKey,
    publishScenario,
    type ScenarioMessage,
    type Vehicle,
} from "../../drivers/publish-scenario";
import { expectNoViolations, waitForMap } from "../../dsl/accessibility";
import { openConsole, waitForTrail } from "../../dsl/console";
import { expect, test } from "../../fixtures";

// axe while the Feed reports, so the Staleness banner is down (VER-10).

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const FRESH_TIMEOUT_MS = 30_000;
// The Feed reports once a second for this long, so the banner stays down while axe reads the page.
const FRESH_SECONDS = 40;

test("axe finds no violation with the Staleness banner down", async ({ consolePage }, testInfo) => {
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
    const pageErrors = consolePage.collectPageErrors();
    await openConsole(consolePage);
    await waitForMap(consolePage);
    const published = publishScenario(testInfo, { messages });
    await waitForTrail(consolePage, getVehicleKey(vehicle));
    await expect(consolePage.banner).toBeEmpty({ timeout: FRESH_TIMEOUT_MS });

    await expectNoViolations(consolePage, testInfo, "axe-banner-down");

    await expect(consolePage.banner, "the banner was down for the whole scan").toBeEmpty();
    expect(pageErrors).toEqual([]);
    await published;
});
