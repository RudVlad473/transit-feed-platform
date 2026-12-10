import { findContractFailures, type Frame } from "../../drivers/frame-contracts";
import { expect, test } from "../../drivers/map-origin";
import { openConsole, readHaltRings, waitForTrail } from "../../drivers/map-trails";
import {
    createFreshVehicles,
    createPositionReport,
    createSentinelReports,
    createStopReport,
    getVehicleKey,
    publishScenario,
    type ScenarioMessage,
    type Vehicle,
} from "../../drivers/publish-scenario";

/*
 * The boundary test of ADR-tech-0017 between the browser and console-server, against the real other side in
 * the nonprod cluster. Its sibling, the event schemas, is in ../scenario-log/boundary.spec.ts.
 */

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const STOP_ID = 1040129;
const SERVER_TIME_PATH = "/api/v1/server-time";
const RING_TIMEOUT_MS = 60_000;

test("boundary: browser and console-server — every frame the page receives matches its contract", async ({
    page,
}, testInfo) => {
    test.setTimeout(240_000);
    const [vehicle, sentinel] = createFreshVehicles(2) as [Vehicle, Vehicle];
    // The page's own network layer is the witness: what the browser received, before the client reads it.
    const session = await page.context().newCDPSession(page);
    await session.send("Network.enable");
    const frames: Frame[] = [];
    session.on("Network.eventSourceMessageReceived", (event) => {
        frames.push({ name: event.eventName, data: event.data });
    });
    const serverTimeAnswers: Promise<{ status: number; text: string }>[] = [];
    page.on("response", (response) => {
        if (new URL(response.url()).pathname === SERVER_TIME_PATH) {
            serverTimeAnswers.push(response.text().then((text) => ({ status: response.status(), text })));
        }
    });
    const messages: ScenarioMessage[] = [
        createPositionReport("before", vehicle, 8, 60.17, 24.944),
        createStopReport(vehicle, "arrival", STOP_ID, 6, 60.17, 24.944),
        createPositionReport("standing", vehicle, 3, 60.17005, 24.944),
        ...createSentinelReports(sentinel),
    ];

    await openConsole(page);
    await publishScenario(testInfo, { messages });
    await waitForTrail(page, getVehicleKey(sentinel));
    await expect
        .poll(async () => (await readHaltRings(page))?.some((ring) => ring.key === getVehicleKey(vehicle)) ?? false, {
            message: `a halt ring of ${getVehicleKey(vehicle)} on the map`,
            timeout: RING_TIMEOUT_MS,
        })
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
