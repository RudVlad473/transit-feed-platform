import { type FocusedStop } from "../../drivers/console/console-page";
import { expectNoViolations, waitForMap } from "../../dsl/console/accessibility";
import { ATTRIBUTION } from "../../dsl/console/attribution";
import { openConsole, STALE_TEXT } from "../../dsl/console/console";
import { QUIET_TIMEOUT_MS } from "../../dsl/console/staleness-waits";
import { expect, test } from "../../fixtures";

test.describe.configure({ retries: 0 });

// The tab stops in DOM order.
const TAB_STOPS = [
    // The time cursor's steps back; while live the steps forward are disabled and Back to live is not there.
    "−1 h",
    "−1 min",
    "−10 s",
    "deck-events-root",
    "map canvas",
    "trail slider",
    "OpenFreeMap",
    "© OpenMapTiles",
    "OpenStreetMap",
    "Vehicles © HSL 2026",
];

test("every tab stop shows a visible focus outline", async ({ consolePage }) => {
    await openConsole(consolePage);
    await waitForMap(consolePage);

    const focused: FocusedStop[] = [];
    for (const _stop of TAB_STOPS) {
        await consolePage.pressTab();
        focused.push(await consolePage.readFocus());
    }

    expect(focused).toEqual(
        TAB_STOPS.map((stop) => ({ stop, isFocusVisible: true, hasOutline: true, isOutlineClipped: false })),
    );
});

test("without WebGL 2 the page says the map is unavailable", async ({ consoleWithoutWebGl }) => {
    const { consolePage, unrouted } = consoleWithoutWebGl;
    const pageErrors = consolePage.collectPageErrors();

    await openConsole(consolePage);

    await expect.soft(consolePage.findMapText("WebGL 2")).toBeVisible();
    await expect.soft(consolePage.findHeading("HSL live vehicles")).toBeVisible();
    await expect.soft(consolePage.lastDataLabel).toBeVisible();
    await expect.soft(consolePage.latencyMeter).toBeVisible();
    await expect.soft(consolePage.findMapText(ATTRIBUTION)).toBeVisible();
    expect(pageErrors).toEqual([]);
    expect(unrouted).toEqual([]);
});

test("axe finds no violation with the Staleness banner up", async ({ consolePage }, testInfo) => {
    const pageErrors = consolePage.collectPageErrors();
    await openConsole(consolePage);
    await waitForMap(consolePage);
    await expect(consolePage.banner).toHaveText(STALE_TEXT, { timeout: QUIET_TIMEOUT_MS });

    await expectNoViolations(consolePage, testInfo, "axe-banner-up");

    await expect(consolePage.banner, "the banner was up for the whole scan").toHaveText(STALE_TEXT);
    expect(pageErrors).toEqual([]);
});
