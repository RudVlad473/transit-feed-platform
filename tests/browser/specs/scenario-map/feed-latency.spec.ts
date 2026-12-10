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
// One degree of latitude is about 111 km, so a step a second is about 6 m/s.
const STEP_DEGREES = 0.00005;
// Each report is published this long after its Event time: the scenario cannot date a report ahead of its start.
const LATENESS_SECONDS = 15;

test("the meter shows both latencies with the playback delay inside them", async ({ page }, testInfo) => {
    const [vehicle] = createFreshVehicles(1) as [Vehicle];
    const messages: ScenarioMessage[] = [];
    for (let second = 0; second <= LATENESS_SECONDS; second += 1) {
        messages.push(
            createPositionReport(
                `moving-${String(second)}`,
                vehicle,
                LATENESS_SECONDS - second,
                60.17 + second * STEP_DEGREES,
                24.946,
                1,
            ),
        );
    }
    const meter = page.getByText(/^Event to screen /);
    await openConsole(page);
    // Only live reports count, so a page that has had only the backlog states no value.
    await expect(meter).toHaveText(NO_VALUES);

    const published = publishScenario(testInfo, { messages });
    await waitForTrail(page, getVehicleKey(vehicle));
    await published;

    await expect(meter).toHaveText(VALUES, { timeout: METER_TIMEOUT_MS });
    const [, eventToScreen, ingestToScreen] = VALUES.exec((await meter.textContent()) ?? "") ?? [];
    expect(Number(ingestToScreen), "Received to screen, at least the playback delay").toBeGreaterThanOrEqual(3);
    expect(Number(eventToScreen), "Event to screen, at least the lateness and the delay").toBeGreaterThanOrEqual(18);
});
