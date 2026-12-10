import { expectNoViolations, waitForMap } from "../../dsl/accessibility";
import { openConsole, STALE_TEXT } from "../../dsl/console";
import { expect, test } from "../../fixtures";

// Keyboard focus, the page without WebGL 2 and axe with the banner up (SERVE-09, VER-10).

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const ATTRIBUTION = "OpenFreeMap © OpenMapTiles Data from OpenStreetMap";
// Longer than the quiet the banner waits for.
const QUIET_TIMEOUT_MS = 90_000;

// The tab stops in DOM order, as 04-RESEARCH.md Pattern 7 measured them.
const TAB_STOPS = ["deck-events-root", "map canvas", "trail slider", "OpenFreeMap", "© OpenMapTiles", "OpenStreetMap"];

test("every tab stop shows a visible focus outline", async ({ consolePage }) => {
    await openConsole(consolePage);
    await waitForMap(consolePage);

    for (const stop of TAB_STOPS) {
        await consolePage.pressTab();

        expect
            .soft(await consolePage.readFocus(), stop)
            .toEqual({ stop, isFocusVisible: true, hasOutline: true, isOutlineClipped: false });
    }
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
