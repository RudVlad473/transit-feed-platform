import { createFreshVehicles, type Vehicle } from "../../drivers/publish-scenario";
import { expectNoViolations, waitForMap } from "../../dsl/accessibility";
import { openConsole, startPublishingAndWaitForTrail } from "../../dsl/console";
import { createReportsEverySecond } from "../../dsl/moving-vehicle";
import { expect, test } from "../../fixtures";

// axe while the Feed reports, so the Staleness banner is down (VER-10).

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const FRESH_TIMEOUT_MS = 30_000;
// The Feed reports once a second for this long, so the banner stays down while axe reads the page.
const FRESH_SECONDS = 40;

test("axe finds no violation with the Staleness banner down", async ({ consolePage }, testInfo) => {
    const [vehicle] = createFreshVehicles(1) as [Vehicle];
    const messages = createReportsEverySecond(vehicle, FRESH_SECONDS);
    const pageErrors = consolePage.collectPageErrors();
    await openConsole(consolePage);
    await waitForMap(consolePage);
    const { published } = await startPublishingAndWaitForTrail(consolePage, testInfo, messages, vehicle);
    await expect(consolePage.banner).toBeEmpty({ timeout: FRESH_TIMEOUT_MS });

    await expectNoViolations(consolePage, testInfo, "axe-banner-down");

    await expect(consolePage.banner, "the banner was down for the whole scan").toBeEmpty();
    expect(pageErrors).toEqual([]);
    await published;
});
