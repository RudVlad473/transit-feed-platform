import { expect } from "@playwright/test";

import { type ConsolePage } from "../../drivers/console/console-page";

// What more than one spec of the time cursor needs.

/*
 * The history refuses a moment until it has archived the 60 s of reports after it. console-server may answer sooner,
 * once it holds a report as new as the moment: up to 85 s after a step of 10 s from a quiet Feed. The console asks
 * again every 5 s.
 */
export const PICTURE_TIMEOUT_MS = 120_000;

// Longer than the 10 s a case steps back, so nothing as new as the moment it asks for has been recorded.
const QUIET_SECONDS = 12;

/** The newest drawn point of the Vehicle, as `[longitude, latitude]`, or null while it has no trail. */
export const readNewestPoint = async (consolePage: ConsolePage, key: string): Promise<[number, number] | null> => {
    const trails = (await consolePage.readTrails())?.filter((trail) => trail.key === key);
    return trails?.at(-1)?.path.at(-1) ?? null;
};

/** Waits until the Feed has been quiet long enough for a moment 10 s back to be newer than anything recorded. */
export const waitForQuiet = async (consolePage: ConsolePage): Promise<void> => {
    await expect
        .poll(() => consolePage.readSecondsSinceLastData(), { timeout: 30_000 })
        .toBeGreaterThanOrEqual(QUIET_SECONDS);
};
