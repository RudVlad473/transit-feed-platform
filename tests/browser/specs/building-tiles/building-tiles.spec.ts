import { type Page } from "@playwright/test";

import { type ConsolePage, FIRST_LOAD_TIMEOUT_MS } from "../../drivers/console-page";
import { movePointer, panUntilNewTile, type Point, wheelUntilZoom } from "../../drivers/map-gestures";
import {
    countBuildingTileRequests,
    type ReadBuildingTiles,
    waitForBuildingTile,
    watchBuildingTiles,
} from "../../drivers/map-tiles";
import { openConsoleAndWaitForMap } from "../../dsl/console";
import { expect, test } from "../../fixtures";

/*
 * These cases need the nonprod cluster, which reads only the test broker
 * (`scripts/cluster/cluster.fish run`).
 * Expected values come from ADR 0010 and the contracts, never from a run.
 */

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

/*
 * The building layer selects tiles from viewport zoom 12.5 upward (tile zoom is round(zoom + zoomOffset 1),
 * and the layer's minZoom is 14: getTileIndices in @deck.gl/geo-layers), so a walk below 12.5 loads no
 * tile and a walk to 15 is past tile level 14, the only level the layer asks for.
 */
const BELOW_TILE_MINIMUM_ZOOM = 12.5;
const PAST_LEVEL_14_ZOOM = 15;
const WHEEL_STEP = 100;
const TILE_POLL_INTERVAL_MS = 2_000;

// The emitted file is mvt-worker-<hash>.js under /assets, on the page's own origin.
const isBundledMvtWorker = (workerUrl: string, pageOrigin: string): boolean => {
    const url = new URL(workerUrl);
    return url.origin === pageOrigin && /^\/assets\/mvt-worker(-[\w-]+)?\.js$/.test(url.pathname);
};

const readMapCentre = async (consolePage: ConsolePage): Promise<Point> => {
    const region = await consolePage.readMapBox();
    expect(region, "the map region has a box").not.toBeNull();
    return { x: (region?.x ?? 0) + (region?.width ?? 0) / 2, y: (region?.y ?? 0) + (region?.height ?? 0) / 2 };
};

// Passes when the count has not changed between two polls, so a request still to be made has had time to appear.
const waitUntilTileRequestsAreQuiet = async (count: () => number | Promise<number>): Promise<void> => {
    let previous = -1;
    await expect
        .poll(
            async () => {
                const current = await count();
                const quiet = current === previous;
                previous = current;
                return quiet;
            },
            { message: "building tile requests stopped", intervals: [TILE_POLL_INTERVAL_MS], timeout: 60_000 },
        )
        .toBe(true);
};

/*
 * The window of viewport zoom where the layer has its fewest and still some tiles: 12.5 is the lowest
 * zoom that selects any (see above), and the map is left within 0.4 of it.
 */
const TILE_WINDOW_TOP_ZOOM = 12.9;
const FINE_WHEEL_STEP = 20;
// Zoom 16 selects about 4 tiles, so deck.gl's default cache cap (5 times the selection) is about 20.
const ZOOMED_IN_ZOOM = 16;
/*
 * A wheel notch this large zooms by almost one level, the most one event can, so a long zoom takes
 * about 4 frames where WHEEL_STEP takes about 7.
 */
const LONG_WHEEL_STEP = 300;

// NaN equals nothing, so a poll with a fetch still in flight is never quiet.
const settledRequestCount = (read: ReadBuildingTiles) => async (): Promise<number> => {
    const tiles = await read();
    return tiles.pending === 0 ? tiles.requestCount : Number.NaN;
};

const zoomIntoTileWindow = async (page: Page, zoomOutStep = WHEEL_STEP): Promise<void> => {
    await wheelUntilZoom(page, zoomOutStep, (zoom) => zoom <= TILE_WINDOW_TOP_ZOOM);
    await wheelUntilZoom(page, -FINE_WHEEL_STEP, (zoom) => zoom >= BELOW_TILE_MINIMUM_ZOOM);
};

test.describe("console on nonprod", () => {
    test("the building tiles are parsed by the bundled worker while the page zooms across level 14", async ({
        page,
        consolePage,
    }) => {
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 240_000);
        const workers = consolePage.collectWorkers();
        const pageTexts = consolePage.collectConsoleTexts();
        const pageErrors = consolePage.collectPageErrors();
        const countTileRequests = countBuildingTileRequests(page);
        const readViolations = await consolePage.watchPolicyViolations();
        const firstTile = waitForBuildingTile(page, 30_000);
        await openConsoleAndWaitForMap(consolePage);
        await firstTile;

        await movePointer(page, await readMapCentre(consolePage));
        await wheelUntilZoom(page, WHEEL_STEP, (zoom) => zoom < BELOW_TILE_MINIMUM_ZOOM);
        await wheelUntilZoom(page, -WHEEL_STEP, (zoom) => zoom >= PAST_LEVEL_14_ZOOM);
        await waitUntilTileRequestsAreQuiet(countTileRequests);

        const violations = await readViolations();
        const pageOrigin = consolePage.getOrigin();
        expect
            .soft(
                workers.urls.filter((workerUrl) => isBundledMvtWorker(workerUrl, pageOrigin)),
                `a worker from the page's own origin at /assets/mvt-worker-*.js; workers seen: ${workers.urls.join(", ")}`,
            )
            .not.toEqual([]);
        expect.soft(violations, "Content-Security-Policy violations (directive and blocked URI)").toEqual([]);
        expect.soft(pageErrors, "page errors while the page zooms").toEqual([]);
        expect
            .soft(
                [...pageTexts, ...workers.consoleTexts].filter((text) =>
                    /Content.Security.Policy|Failed to load worker|importScripts/i.test(text),
                ),
                "console messages (page or worker) about a refused policy or a worker that failed to load",
            )
            .toEqual([]);
    });

    test("a building tile already received is not requested again after zooming in, panning and zooming out", async ({
        page,
        consolePage,
    }) => {
        /*
         * Measured 2026-12-04: 1.2 min on an idle host. Every zoom and pan frame is rendered in software,
         * and the same steps took 8.4 min before they were shortened, on a host busy with other work, so
         * the limit leaves about four times the idle figure.
         */
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 240_000);
        const read = await watchBuildingTiles(page);
        const quiet = () => waitUntilTileRequestsAreQuiet(settledRequestCount(read));
        await openConsoleAndWaitForMap(consolePage);
        await movePointer(page, await readMapCentre(consolePage));
        await quiet();

        await zoomIntoTileWindow(page);
        await quiet();
        await wheelUntilZoom(page, -LONG_WHEEL_STEP, (zoom) => zoom >= ZOOMED_IN_ZOOM);
        await quiet();
        // A tile created now is the moment deck.gl resizes its cache.
        await panUntilNewTile(page, await readMapCentre(consolePage), async () => (await read()).distinctRequested);
        await quiet();
        const completedBeforeZoomingOut = (await read()).completedCount;
        await zoomIntoTileWindow(page, LONG_WHEEL_STEP);
        await quiet();
        const { refetched } = await read();

        expect(completedBeforeZoomingOut, "tiles received before the second zoom out").toBeGreaterThan(0);
        expect(refetched, `${String(refetched.length)} tile URLs requested again after their response`).toEqual([]);
    });
});
