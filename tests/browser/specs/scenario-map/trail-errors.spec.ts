import { FIRST_LOAD_TIMEOUT_MS } from "../../drivers/console-page";
import { createFreshVehicles, type Vehicle } from "../../drivers/publish-scenario";
import { openConsoleAndWaitForMap, startPublishingAndWaitForTrail } from "../../dsl/console";
import { createReportsEverySecond } from "../../dsl/moving-vehicle";
import { expect, test } from "../../fixtures";

/*
 * Needs the nonprod cluster, which reads only the test broker
 * (`scripts/cluster/cluster.fish run`).
 */

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

// The Feed reports once a second for this long while the case watches the trails.
const FRESH_SECONDS = 20;

test.describe("console on nonprod", () => {
    test("the trails run without a console error, page error or policy violation", async ({
        consolePage,
    }, testInfo) => {
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 60_000);
        const [vehicle] = createFreshVehicles(1) as [Vehicle];
        const messages = createReportsEverySecond(vehicle, FRESH_SECONDS);
        const pageErrors = consolePage.collectPageErrors();
        const consoleErrors = consolePage.collectConsoleTexts("error");
        const consoleWarnings = consolePage.collectConsoleTexts("warning");
        const readViolations = await consolePage.watchPolicyViolations();
        await openConsoleAndWaitForMap(consolePage);

        const { published } = await startPublishingAndWaitForTrail(consolePage, testInfo, messages, vehicle);
        // The rest of the reports is the time the trail is watched for errors.
        await published;
        const violations = await readViolations();
        await testInfo.attach("console-warnings", {
            body: consoleWarnings.join("\n"),
            contentType: "text/plain",
        });

        expect.soft(violations, "Content-Security-Policy violations (directive and blocked URI)").toEqual([]);
        expect.soft(pageErrors, "page errors while the trails animate").toEqual([]);
        expect.soft(consoleErrors, "console errors while the trails animate").toEqual([]);
    });
});
