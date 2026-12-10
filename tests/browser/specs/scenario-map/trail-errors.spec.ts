import { FIRST_LOAD_TIMEOUT_MS, openConsoleAndWaitForMap } from "../../drivers/console-map";
import { expect, test } from "../../drivers/map-origin";
import { waitForTrail } from "../../drivers/map-trails";
import {
    createFreshVehicles,
    createPositionReport,
    getVehicleKey,
    publishScenario,
    type ScenarioMessage,
    type Vehicle,
} from "../../drivers/publish-scenario";

/*
 * Needs the nonprod cluster, which reads only the test broker
 * (`scripts/cluster/cluster.fish run`).
 */

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

// The Feed reports once a second for this long while the case watches the trails.
const FRESH_SECONDS = 20;

test.describe("console on nonprod", () => {
    test("the trails run without a console error, page error or policy violation", async ({ page }, testInfo) => {
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 60_000);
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
        const consoleErrors: string[] = [];
        const consoleWarnings: string[] = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));
        page.on("console", (message) => {
            if (message.type() === "error") {
                consoleErrors.push(message.text());
            } else if (message.type() === "warning") {
                consoleWarnings.push(message.text());
            }
        });
        await page.addInitScript(() => {
            const violations: string[] = [];
            (window as unknown as { __violations: string[] }).__violations = violations;
            document.addEventListener("securitypolicyviolation", (event) => {
                violations.push(`${event.violatedDirective} blocked ${event.blockedURI}`);
            });
        });
        await openConsoleAndWaitForMap(page);

        const published = publishScenario(testInfo, { messages });
        await waitForTrail(page, getVehicleKey(vehicle));
        // The rest of the reports is the time the trail is watched for errors.
        await published;
        const violations = await page.evaluate(() => (window as unknown as { __violations: string[] }).__violations);
        await testInfo.attach("console-warnings", {
            body: consoleWarnings.join("\n"),
            contentType: "text/plain",
        });

        expect.soft(violations, "Content-Security-Policy violations (directive and blocked URI)").toEqual([]);
        expect.soft(pageErrors, "page errors while the trails animate").toEqual([]);
        expect.soft(consoleErrors, "console errors while the trails animate").toEqual([]);
    });
});
