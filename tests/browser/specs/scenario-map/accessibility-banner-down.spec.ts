import { createFreshVehicles, type Vehicle } from "../../drivers/feed/publish-scenario";
import { expectNoViolations, waitForMap } from "../../dsl/console/accessibility";
import { openConsole, startPublishingAndWaitForTrail } from "../../dsl/console/console";
import { FRESH_TIMEOUT_MS } from "../../dsl/console/staleness-waits";
import { createReportsEverySecond } from "../../dsl/feed/moving-vehicle";
import { expect, test } from "../../fixtures";

test.describe.configure({ retries: 0 });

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
