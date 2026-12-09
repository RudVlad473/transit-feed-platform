import { writeFile } from "node:fs/promises";

import AxeBuilder from "@axe-core/playwright";
import { type Page, type TestInfo } from "@playwright/test";

import { expect, routeMapOrigin, test } from "../drivers/map-origin";
import { openConsole, readLayerIds, waitForTrail } from "../drivers/map-trails";
import {
    createFreshVehicles,
    createPositionReport,
    getVehicleKey,
    publishScenario,
    type ScenarioMessage,
    type Vehicle,
} from "../drivers/publish-scenario";

// Keyboard focus, the page without WebGL 2 and axe (SERVE-09, VER-10).

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const STALE_TEXT = "Data is stale: the map shows the last positions";
const ATTRIBUTION = "OpenFreeMap © OpenMapTiles Data from OpenStreetMap";
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const NO_WEBGL_ARGS = ["--disable-gpu", "--disable-3d-apis", "--disable-software-rasterizer"];
// Longer than the quiet the banner waits for.
const QUIET_TIMEOUT_MS = 90_000;
const FRESH_TIMEOUT_MS = 30_000;
// The Feed reports once a second for this long, so the banner stays down while axe reads the page.
const FRESH_SECONDS = 40;

// The tab stops in DOM order, as 04-RESEARCH.md Pattern 7 measured them.
const TAB_STOPS = ["deck-events-root", "map canvas", "trail slider", "OpenFreeMap", "© OpenMapTiles", "OpenStreetMap"];

// The trail slider's <output> has the status role too; its text is the trail's seconds.
const locateBanner = (page: Page) => page.getByRole("status").filter({ hasNotText: /^\d+ s$/ });

const waitForMap = (page: Page) => expect.poll(() => readLayerIds(page), { message: "the map" }).not.toBeNull();

// Two of the stops are third-party elements with no role or name of their own to select them by.
const readFocus = (page: Page) =>
    page.evaluate(() => {
        const element = document.activeElement as HTMLElement;
        const style = getComputedStyle(element);
        const names: [string, string][] = [
            [".deck-events-root", "deck-events-root"],
            [".maplibregl-canvas", "map canvas"],
            ["input[type=range]", "trail slider"],
        ];
        const name = names.find(([selector]) => element.matches(selector))?.[1];
        /*
         * An ancestor that hides its overflow cuts off an outline reaching past it, and the computed style
         * stays the same. Not seen here: an outline covered by something drawn over it.
         */
        const box = element.getBoundingClientRect();
        const reach = Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
        let isOutlineClipped = false;
        for (let parent = element.parentElement; parent; parent = parent.parentElement) {
            if (getComputedStyle(parent).overflow !== "visible") {
                const frame = parent.getBoundingClientRect();
                isOutlineClipped ||=
                    box.left - reach < frame.left ||
                    box.top - reach < frame.top ||
                    box.right + reach > frame.right ||
                    box.bottom + reach > frame.bottom;
            }
        }
        return {
            stop: name ?? element.textContent,
            isFocusVisible: element.matches(":focus-visible"),
            hasOutline: style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0,
            isOutlineClipped,
        };
    });

const expectNoViolations = async (page: Page, testInfo: TestInfo, name: string): Promise<void> => {
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    // A file and not a body: the list reporter keeps no body of a passing test, and `incomplete` is read by hand.
    const path = testInfo.outputPath(`${name}.json`);
    await writeFile(path, JSON.stringify(results, null, 2));
    await testInfo.attach(name, { path, contentType: "application/json" });
    expect(results.violations).toEqual([]);
};

test("every tab stop shows a visible focus outline", async ({ page }) => {
    await openConsole(page);
    await waitForMap(page);

    for (const stop of TAB_STOPS) {
        await page.keyboard.press("Tab");

        expect
            .soft(await readFocus(page), stop)
            .toEqual({ stop, isFocusVisible: true, hasOutline: true, isOutlineClipped: false });
    }
});

// Its own browser: launch arguments are a worker's option, which a describe block cannot change.
test("without WebGL 2 the page says the map is unavailable", async ({ playwright, baseURL }) => {
    const browser = await playwright.chromium.launch({ args: NO_WEBGL_ARGS });
    try {
        const context = await browser.newContext({ baseURL });
        // The fixture routes the test's own context, not one of a browser launched here.
        const unrouted = await routeMapOrigin(context, baseURL);
        const page = await context.newPage();
        const pageErrors: string[] = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));
        await openConsole(page);
        const map = page.getByRole("region", { name: "Vehicle map" });

        await expect.soft(map.getByText("WebGL 2")).toBeVisible();
        await expect.soft(page.getByRole("heading", { name: "HSL live vehicles" })).toBeVisible();
        await expect.soft(page.getByText(/^(No data yet|Last data \d+ s ago)$/)).toBeVisible();
        await expect.soft(page.getByText(/^Event to screen /)).toBeVisible();
        await expect.soft(map.getByText(ATTRIBUTION)).toBeVisible();
        expect(pageErrors).toEqual([]);
        expect(unrouted).toEqual([]);
    } finally {
        await browser.close();
    }
});

test("axe finds no violation with the Staleness banner up", async ({ page }, testInfo) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await openConsole(page);
    await waitForMap(page);
    await expect(locateBanner(page)).toHaveText(STALE_TEXT, { timeout: QUIET_TIMEOUT_MS });

    await expectNoViolations(page, testInfo, "axe-banner-up");

    await expect(locateBanner(page), "the banner was up for the whole scan").toHaveText(STALE_TEXT);
    expect(pageErrors).toEqual([]);
});

test("axe finds no violation with the Staleness banner down", async ({ page }, testInfo) => {
    const [vehicle] = createFreshVehicles(1) as [Vehicle];
    const messages: ScenarioMessage[] = [];
    for (let second = 0; second <= FRESH_SECONDS; second += 1) {
        messages.push(
            createPositionReport(
                `r-${String(second)}`,
                vehicle,
                FRESH_SECONDS - second,
                60.17 + second * 0.00005,
                24.946,
                1,
            ),
        );
    }
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await openConsole(page);
    await waitForMap(page);
    const published = publishScenario(testInfo, { messages });
    await waitForTrail(page, getVehicleKey(vehicle));
    await expect(locateBanner(page)).toBeEmpty({ timeout: FRESH_TIMEOUT_MS });

    await expectNoViolations(page, testInfo, "axe-banner-down");

    await expect(locateBanner(page), "the banner was down for the whole scan").toBeEmpty();
    expect(pageErrors).toEqual([]);
    await published;
});
