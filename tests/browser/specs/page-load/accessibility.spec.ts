import { expectNoViolations, waitForMap } from "../../dsl/console/accessibility";
import { ATTRIBUTION } from "../../dsl/console/attribution";
import { openConsole, STALE_TEXT } from "../../dsl/console/console";
import { QUIET_TIMEOUT_MS } from "../../dsl/console/staleness-waits";
import { expect, test } from "../../fixtures";

test.describe.configure({ retries: 0 });

// The tab stops in the order they are read: the map, its controls, the time section from its top, the attribution.
const MAP_STOPS = ["deck-events-root", "map canvas"];
const CONTROL_STOPS = ["Tactical map", "Hide interface"];
const LEGEND_STOPS = ["Bus", "Tram", "Train", "Metro", "Ferry", "Other"];
// While live the steps forward and Live are disabled, so they are no stops.
const STEP_STOPS = ["−1 h", "−1 min", "−10 s"];
const CURSOR_STOPS = [...LEGEND_STOPS, "Trail", "Time cursor, last 7 days"];
const ATTRIBUTION_STOPS = ["© HSL 2026", "CC BY 4.0", "OpenFreeMap", "© OpenMapTiles", "OpenStreetMap"];

// The page has one arrangement from 1152px and another below it; the second size is the design brief's phone.
const SIZES = [
    {
        name: "on a desktop",
        viewport: { width: 1280, height: 720 },
        stops: [
            ...MAP_STOPS,
            ...CONTROL_STOPS,
            ...CURSOR_STOPS,
            ...STEP_STOPS,
            "Day",
            "Time, Helsinki",
            "Go",
            ...ATTRIBUTION_STOPS,
        ],
    },
    {
        name: "on a phone",
        viewport: { width: 390, height: 844 },
        // "Go to" is behind the readout.
        stops: [...MAP_STOPS, ...CONTROL_STOPS, ...CURSOR_STOPS, "time readout", ...STEP_STOPS, ...ATTRIBUTION_STOPS],
    },
];
const HIDDEN_STOPS = [...MAP_STOPS, "Show interface", ...ATTRIBUTION_STOPS];

/** A tab stop whose focus is seen. */
const toSeenStop = (stop: string) => ({
    stop,
    isFocusVisible: true,
    hasOutline: true,
    outlineColour: "rgb(255, 255, 255)",
    isOutlineClipped: false,
    isOutlineInWindow: true,
});

for (const { name, viewport, stops } of SIZES) {
    test.describe(name, () => {
        test.use({ viewport });

        test("every tab stop shows a visible focus outline", async ({ consolePage }) => {
            await openConsole(consolePage);
            await waitForMap(consolePage);

            const focused = await consolePage.tabThroughStops(stops.length);

            expect(focused).toEqual(stops.map(toSeenStop));
        });

        test("with the interface hidden, the only tab stops are the map, the way back and the attribution", async ({
            consolePage,
        }) => {
            await openConsole(consolePage);
            await waitForMap(consolePage);
            await consolePage.findButton("Hide interface").press("Enter");
            await expect(consolePage.findButton("Show interface")).toBeFocused();
            await consolePage.moveFocusToPageStart();

            const focused = await consolePage.tabThroughStops(HIDDEN_STOPS.length);

            expect(focused).toEqual(HIDDEN_STOPS.map(toSeenStop));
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
    });
}

test("without WebGL 2 the page says the map is unavailable", async ({ consoleWithoutWebGl }) => {
    const { consolePage, unrouted } = consoleWithoutWebGl;
    const pageErrors = consolePage.collectPageErrors();

    await openConsole(consolePage);

    await expect.soft(consolePage.findMapText("WebGL 2")).toBeVisible();
    await expect.soft(consolePage.findHeading("HSL live vehicles")).toBeVisible();
    await expect.soft(consolePage.lastDataLabel).toBeVisible();
    await expect.soft(consolePage.latencyMeter).toBeVisible();
    await expect.soft(consolePage.findText(ATTRIBUTION)).toBeVisible();
    // Without a map there is nothing to flatten or to bare.
    await expect.soft(consolePage.tacticalMap).toHaveCount(0);
    await expect.soft(consolePage.findButton("Hide interface")).toHaveCount(0);
    expect(pageErrors).toEqual([]);
    expect(unrouted).toEqual([]);
});
