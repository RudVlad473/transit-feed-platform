import { findContractFailures } from "../../drivers/frame-contracts";
import {
    createFreshVehicles,
    createPositionReport,
    createSentinelReports,
    createStopReport,
    getVehicleKey,
    type ScenarioMessage,
    type Vehicle,
} from "../../drivers/publish-scenario";
import { recordServerTimeAnswers, recordStreamFrames } from "../../drivers/received-frames";
import { openConsole, publishAndWaitForTrail } from "../../dsl/console";
import { expect, test } from "../../fixtures";

/*
 * The boundary test of ADR-tech-0017 between the browser and console-server, against the real other side in
 * the nonprod cluster. The event schemas are tested by the services that write and read the topics.
 */

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const STOP_ID = 1040129;
const RING_TIMEOUT_MS = 60_000;

test("boundary: browser and console-server — every frame the page receives matches its contract", async ({
    page,
    consolePage,
}, testInfo) => {
    test.setTimeout(240_000);
    const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
    const frames = await recordStreamFrames(page);
    const serverTimeAnswers = recordServerTimeAnswers(page);
    const messages: ScenarioMessage[] = [
        createPositionReport("before", vehicle, 8, 60.17, 24.944),
        createStopReport(vehicle, "arrival", STOP_ID, 6, 60.17, 24.944),
        createPositionReport("standing", vehicle, 3, 60.17005, 24.944),
        ...createSentinelReports(sentinel),
    ];

    await openConsole(consolePage);
    await publishAndWaitForTrail(consolePage, testInfo, messages, sentinel);
    await expect
        .poll(
            async () =>
                (await consolePage.readHaltRings())?.some((ring) => ring.key === getVehicleKey(vehicle)) ?? false,
            { message: `a halt ring of ${getVehicleKey(vehicle)} on the map`, timeout: RING_TIMEOUT_MS },
        )
        .toBe(true);
    const answers = await Promise.all(serverTimeAnswers);

    // Each kind arrived at least once, so the validation below is not over an empty list.
    const names = new Set(frames.map((frame) => frame.name));
    expect([...names].sort(), "event names the page received").toEqual([
        "vehicle-backlog",
        "vehicle-halt",
        "vehicle-position",
    ]);
    expect(answers.length, "server-time answers").toBeGreaterThanOrEqual(1);

    // An unknown event name is a failure too, not a frame to skip.
    const failures = findContractFailures(frames, answers);
    await testInfo.attach("contract-failures", { body: failures.join("\n"), contentType: "text/plain" });
    expect(failures, "frames and answers that break their contract").toEqual([]);
});
