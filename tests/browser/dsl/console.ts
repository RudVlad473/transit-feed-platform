import { expect, type TestInfo } from "@playwright/test";

import { type ConsolePage } from "../drivers/console-page";
import { getVehicleKey, publishScenario, type ScenarioMessage, type Vehicle } from "../drivers/publish-scenario";

// The steps on the console that more than one spec takes.

export const STALE_TEXT = "Data is stale: the map shows the last positions";
const TRAIL_TIMEOUT_MS = 60_000;

/** Opens the console, which is open once its stream request was answered. */
export const openConsole = async (consolePage: ConsolePage): Promise<void> => {
    expect(await consolePage.open()).toBe(200);
};

export const waitForTrail = async (consolePage: ConsolePage, key: string): Promise<void> => {
    await expect
        .poll(async () => (await consolePage.readTrails())?.some((trail) => trail.key === key) ?? false, {
            message: `a trail of ${key} on the map`,
            timeout: TRAIL_TIMEOUT_MS,
        })
        .toBe(true);
};

/** Publishes all the messages, then waits until the vehicle's trail is on the map. */
export const publishAndWaitForTrail = async (
    consolePage: ConsolePage,
    testInfo: TestInfo,
    messages: ScenarioMessage[],
    vehicle: Vehicle,
): Promise<void> => {
    await publishScenario(testInfo, { messages });
    await waitForTrail(consolePage, getVehicleKey(vehicle));
};
