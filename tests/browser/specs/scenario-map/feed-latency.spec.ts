import { createFreshVehicles, createSentinelReports, type Vehicle } from "../../drivers/feed/publish-scenario";
import { openConsole, publishAndWaitForTrail, startPublishingAndWaitForTrail } from "../../dsl/console/console";
import { createReportsEverySecond } from "../../dsl/feed/moving-vehicle";
import { expect, test } from "../../fixtures";

/*
 * The latency meter: Event time to screen and Ingest time to screen, both with the 3 s playback delay
 * inside them.
 */

test.describe.configure({ retries: 0 });

const NO_VALUES = "Event to screen – · Received to screen –";
const VALUES = /^Event to screen (\d+\.\d) s · Received to screen (\d+\.\d) s$/;
const NOTE = "Averages over 60 s. Both include the 3 s playback delay, except for a report that arrives after it.";
// Stops a wait that would never end.
const METER_TIMEOUT_MS = 30_000;
/*
 * Each report is published this long after its Event time (its Stage age at ingest receipt): the scenario
 * cannot date a report ahead of its start.
 */
const STAGE_AGE_AT_INGEST_SECONDS = 15;

test("the meter shows both latencies with the playback delay inside them", async ({ consolePage }, testInfo) => {
    const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const messages = createReportsEverySecond(vehicle, STAGE_AGE_AT_INGEST_SECONDS);
    /*
     * The playhead follows the newest Event time of any Vehicle and is set when the page loads. A page that
     * loads while the backlog holds a report newer than the ones below has its playhead already past them, and
     * the meter counts them at once, without the playhead's delay. So wait until the backlog's newest report is older
     * than they are, then load the page again.
     */
    await openConsole(consolePage);
    // "No data yet" also shows before the backlog has arrived, so the wait needs a reading: the sentinel gives one.
    await publishAndWaitForTrail(consolePage, testInfo, createSentinelReports(sentinel), sentinel);
    await expect
        .poll(async () => (await consolePage.readSecondsSinceLastDataIfAny()) ?? -1, {
            message: "the newest data in the backlog older than the reports to publish",
            timeout: METER_TIMEOUT_MS,
        })
        .toBeGreaterThan(STAGE_AGE_AT_INGEST_SECONDS + 1);
    await openConsole(consolePage);
    // Only live reports count, so a page that has had only the backlog states no value.
    await expect(consolePage.latencyMeter).toHaveText(NO_VALUES);
    await expect(consolePage.latencyNote).toHaveText(NOTE);

    const { published } = await startPublishingAndWaitForTrail(consolePage, testInfo, messages, vehicle);
    await published;

    await expect(consolePage.latencyMeter).toHaveText(VALUES, { timeout: METER_TIMEOUT_MS });
    const [, eventToScreen, ingestToScreen] = VALUES.exec((await consolePage.readLatencyText()) ?? "") ?? [];
    expect(Number(ingestToScreen), "Received to screen, at least the playback delay").toBeGreaterThanOrEqual(3);
    expect(
        Number(eventToScreen),
        "Event to screen, at least the Stage age at ingest and the delay",
    ).toBeGreaterThanOrEqual(18);
});
