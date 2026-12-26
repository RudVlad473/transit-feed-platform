import { type ConsolePage } from "../../drivers/console/console-page";
import { waitForVectorTile } from "../../drivers/map/map-tiles";
import { ATTRIBUTION } from "../../dsl/console/attribution";
import { openConsoleAndWaitForMap } from "../../dsl/console/console";
import { expect, test } from "../../fixtures";

// Expected values come from ADR 0011 (attribution), ADR 0010 and the contracts, never from a run.

test.describe.configure({ retries: 0 });

type Box = { x: number; y: number; width: number; height: number };

const isOverlapping = (one: Box, other: Box): boolean =>
    one.x < other.x + other.width &&
    other.x < one.x + one.width &&
    one.y < other.y + other.height &&
    other.y < one.y + one.height;

/*
 * Counted, so that finding none does not read as covering none. On the desktop: the map's two buttons, the legend's six
 * and the legend itself, six steps, Go, Live, the track and the trail, the day and the time. On the phone "Go to" is
 * behind the readout, a button of its own.
 */
const CONTROL_COUNT = { desktop: 21, phone: 19 };

// The panels' place on the phone ends this far above the bottom (plan 06.1-07's table of places over the map).
const PHONE_PANELS_BOTTOM = 322;

/** How many controls the loaded page has, and the boxes of those the attribution lies on. */
const readCoveredControls = async (consolePage: ConsolePage): Promise<{ count: number; covered: Box[] }> => {
    await consolePage.load();
    await expect(consolePage.findText(ATTRIBUTION)).toBeVisible({ timeout: 30_000 });

    const credit = (await consolePage.readTextBox(ATTRIBUTION)) as Box;
    const controls = (await consolePage.readControlBoxes()) as Box[];

    return { count: controls.length, covered: controls.filter((control) => isOverlapping(control, credit)) };
};

test.describe("console on nonprod", () => {
    test("attribution is visible in full", async ({ consolePage }) => {
        const attribution = consolePage.findText(ATTRIBUTION);

        await consolePage.load();

        await expect(attribution).toBeVisible({ timeout: 30_000 });
        /*
         * toHaveText normalises whitespace, so the links and their spaces compare as one line.
         * The full text is shown as text, not behind a button.
         */
        await expect(attribution).toHaveText(ATTRIBUTION);
    });

    test("the map canvas appears", async ({ page, consolePage }, testInfo) => {
        /*
         * A blank basemap with a working canvas is what a blocked tile worker looks like, so the
         * check is that a vector tile arrives from the map origin.
         * It has to be below zoom 14: the building layer asks for zoom 14 tiles without the basemap's worker.
         */
        const tile = waitForVectorTile(page, (zoom) => zoom < 14, 30_000);

        await consolePage.load();

        // The status is the saved file's own answer, so only the request is the page's behaviour.
        await tile;
        await expect(consolePage.mapCanvas).toBeAttached({ timeout: 30_000 });
        await consolePage.takeScreenshot(testInfo.outputPath("map.png"));
    });

    test("the map opens at the trips example's view", async ({ consolePage }) => {
        await openConsoleAndWaitForMap(consolePage);

        const view = await consolePage.readMapView();

        expect(view, "the map instance is reachable through the React fiber tree").not.toBeNull();
        // The pitch and zoom of deck.gl's trips example.
        expect.soft(view?.pitch, "pitch of the first view").toBe(45);
        expect.soft(view?.zoom, "zoom of the first view").toBe(13);
    });

    test("the attribution links are not covered by the map canvas", async ({ consolePage }) => {
        await consolePage.load();
        await expect(consolePage.findLink("OpenFreeMap")).toBeVisible({ timeout: 30_000 });
        const box = await consolePage.readLinkBox("OpenFreeMap");
        expect(box, "the first attribution link has a box").not.toBeNull();

        /*
         * The element at the link's centre must be the link or inside it: a canvas laid over the
         * attribution (the deck.gl canvas above the map's controls) would be returned instead.
         */
        const hit = await consolePage.describeElementAt(
            (box?.x ?? 0) + (box?.width ?? 0) / 2,
            (box?.y ?? 0) + (box?.height ?? 0) / 2,
        );

        expect(hit, "what the page returns at the centre of the first attribution link").toMatch(/:link$/);
    });

    test("the trips layer is compiled in the page", async ({ consolePage }) => {
        const readShaderSources = await consolePage.watchShaderSources();
        await openConsoleAndWaitForMap(consolePage);

        const sources = await readShaderSources();

        /*
         * The uniform block TripsLayer's shaders read (@deck.gl/geo-layers 9.4.2). It proves the layer
         * exists in the shipped bundle and initialises, not that a trail is visible or fades.
         */
        expect(sources.some((source) => source.includes("trips.currentTime"))).toBe(true);
    });

    test("the attribution covers no control", async ({ consolePage }) => {
        expect(await readCoveredControls(consolePage)).toEqual({ count: CONTROL_COUNT.desktop, covered: [] });
    });
});

test.describe("console on a phone", () => {
    // The phone of the design brief (docs/design/claude-design-live-map-mocks-prompt.md).
    test.use({ viewport: { width: 390, height: 844 } });

    test("the attribution covers no control", async ({ consolePage }) => {
        expect(await readCoveredControls(consolePage)).toEqual({ count: CONTROL_COUNT.phone, covered: [] });

        const legend = await consolePage.readLegendBox();
        // The legend is the time section's highest part.
        expect(legend?.y, "the legend's top edge").toBeGreaterThanOrEqual(844 - PHONE_PANELS_BOTTOM);
        const credit = await consolePage.readTextBox(ATTRIBUTION);
        expect(legend, "the legend has a box").not.toBeNull();
        expect((legend?.y ?? 0) + (legend?.height ?? 0), "the legend's bottom edge").toBeLessThanOrEqual(
            credit?.y ?? 0,
        );
    });
});
