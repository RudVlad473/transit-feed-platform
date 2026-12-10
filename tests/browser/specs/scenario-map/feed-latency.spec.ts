import { createFreshVehicles, type Vehicle } from "../../drivers/publish-scenario";
import { openConsole, startPublishingAndWaitForTrail } from "../../dsl/console";
import { createReportsEverySecond } from "../../dsl/moving-vehicle";
import { expect, test } from "../../fixtures";

/*
 * The latency meter (SERVE-11, SERVE-12, D-10 to D-12): Event time to screen and Ingest time to screen,
 * both with the 3 s playback delay inside them.
 */

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const NO_VALUES = "Event to screen – · Received to screen – (both include the 3 s playback delay)";
const VALUES = /^Event to screen (\d+\.\d) s · Received to screen (\d+\.\d) s \(both include the 3 s playback delay\)$/;
// Stops a wait that would never end.
const METER_TIMEOUT_MS = 30_000;
// Each report is published this long after its Event time: the scenario cannot date a report ahead of its start.
const LATENESS_SECONDS = 15;

test("the meter shows both latencies with the playback delay inside them", async ({ consolePage }, testInfo) => {
    const [vehicle] = createFreshVehicles(1) as [Vehicle];
    const messages = createReportsEverySecond(vehicle, LATENESS_SECONDS);
    await openConsole(consolePage);
    // Only live reports count, so a page that has had only the backlog states no value.
    await expect(consolePage.latencyMeter).toHaveText(NO_VALUES);

    const { published } = await startPublishingAndWaitForTrail(consolePage, testInfo, messages, vehicle);
    await published;

    await expect(consolePage.latencyMeter).toHaveText(VALUES, { timeout: METER_TIMEOUT_MS });
    const [, eventToScreen, ingestToScreen] = VALUES.exec((await consolePage.readLatencyText()) ?? "") ?? [];
    expect(Number(ingestToScreen), "Received to screen, at least the playback delay").toBeGreaterThanOrEqual(3);
    expect(Number(eventToScreen), "Event to screen, at least the lateness and the delay").toBeGreaterThanOrEqual(18);
});
