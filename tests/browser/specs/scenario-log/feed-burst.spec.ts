import { CLEAN_TOPIC, readEndOffset, readKeys } from "../../drivers/event-log";
import { expect, test } from "../../drivers/map-origin";
import { openConsole, readMapTrails, waitForTrail } from "../../drivers/map-trails";
import {
    createFreshVehicles,
    createPositionReport,
    createSentinelReports,
    getVehicleKey,
    publishScenario,
    type Vehicle,
} from "../../drivers/publish-scenario";

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

test("a burst with duplicates and an impossible jump keeps every message on the raw log, gives the Clean log one copy and no jump, and one trail per identity", async ({
    page,
}, testInfo) => {
    test.setTimeout(240_000);
    const [a, b, sentinel] = createFreshVehicles(3) as [Vehicle, Vehicle, Vehicle];
    /*
     * a2's copy comes after the later a3, so it arrives older than what the page holds. A's jump lands far
     * from a3 a moment later: an impossible speed, so the processor drops it.
     */
    const burst = [
        createPositionReport("a1", a, 6, 60.17, 24.94),
        { kind: "repeat" as const, repeats: "a1" },
        createPositionReport("b1", b, 4, 60.17, 24.942),
        createPositionReport("a2", a, 4, 60.17045, 24.94),
        createPositionReport("a3", a, 2, 60.1709, 24.94),
        createPositionReport("a-jump", a, 1, 60.18, 24.94),
        { kind: "repeat" as const, repeats: "a2" },
        createPositionReport("b2", b, 2, 60.17045, 24.942),
        { kind: "repeat" as const, repeats: "b2" },
        createPositionReport("a4", a, 0, 60.17135, 24.94),
        createPositionReport("b3", b, 0, 60.1709, 24.942),
    ];
    await openConsole(page);
    const rawStart = await readEndOffset();
    const cleanStart = await readEndOffset(CLEAN_TOPIC);

    await publishScenario(testInfo, { messages: [...burst, ...createSentinelReports(sentinel)] });
    await waitForTrail(page, getVehicleKey(sentinel));

    const rawKeys = await readKeys(rawStart, await readEndOffset());
    const cleanKeys = await readKeys(cleanStart, await readEndOffset(CLEAN_TOPIC), CLEAN_TOPIC);
    const trails = (await readMapTrails(page)) ?? [];
    const trailsOfA = trails.filter((trail) => trail.key === getVehicleKey(a));
    const trailsOfB = trails.filter((trail) => trail.key === getVehicleKey(b));
    expect
        .soft(
            rawKeys.filter((key) => key === getVehicleKey(a)),
            "raw log records of A",
        )
        .toHaveLength(7);
    expect
        .soft(
            rawKeys.filter((key) => key === getVehicleKey(b)),
            "raw log records of B",
        )
        .toHaveLength(4);
    expect
        .soft(
            cleanKeys.filter((key) => key === getVehicleKey(a)),
            "Clean log records of A",
        )
        .toHaveLength(4);
    expect
        .soft(
            cleanKeys.filter((key) => key === getVehicleKey(b)),
            "Clean log records of B",
        )
        .toHaveLength(3);
    expect(trailsOfA, "trails of A").toHaveLength(1);
    expect(trailsOfB, "trails of B").toHaveLength(1);
    expect.soft(trailsOfA[0]?.path, "points of A").toHaveLength(4);
    expect.soft(trailsOfB[0]?.path, "points of B").toHaveLength(3);
});
