import { type Page } from "@playwright/test";

import { FIRST_LOAD_TIMEOUT_MS, openConsoleAndWaitForMap, readMapView } from "../../drivers/console-map";
import { expect, MAP_ORIGIN, test } from "../../drivers/map-origin";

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
const MAX_WHEEL_STEPS = 60;
const WHEEL_STEP = 100;
const TILE_POLL_INTERVAL_MS = 2_000;

const BUILDING_TILE_PREFIX = "/planet/";
const isBuildingTileUrl = (url: string, origin: string): boolean =>
    url.startsWith(`${origin}${BUILDING_TILE_PREFIX}`) && /\.pbf(\?|$)/.test(url);

// The emitted file is mvt-worker-<hash>.js under /assets, on the page's own origin.
const isBundledMvtWorker = (workerUrl: string, pageOrigin: string): boolean => {
    const url = new URL(workerUrl);
    return url.origin === pageOrigin && /^\/assets\/mvt-worker(-[\w-]+)?\.js$/.test(url.pathname);
};

// Two animation frames let the controller apply the last pointer event before the view is read.
const afterTwoAnimationFrames = async (page: Page): Promise<void> => {
    await page.evaluate(
        () =>
            new Promise<void>((resolve) =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => {
                        resolve();
                    }),
                ),
            ),
    );
};

const wheelUntilZoom = async (page: Page, deltaY: number, done: (zoom: number) => boolean): Promise<void> => {
    let zoom = Number.NaN;
    for (let step = 0; step < MAX_WHEEL_STEPS; step += 1) {
        await afterTwoAnimationFrames(page);
        zoom = (await readMapView(page))?.zoom ?? Number.NaN;
        if (done(zoom)) {
            return;
        }
        await page.mouse.wheel(0, deltaY);
    }
    throw new Error(
        `the zoom did not reach its target in ${String(MAX_WHEEL_STEPS)} wheel steps; last zoom read ${String(zoom)}`,
    );
};

const moveToMapCentre = async (page: Page): Promise<void> => {
    const region = await page.getByRole("region", { name: "Vehicle map" }).boundingBox();
    expect(region, "the map region has a box").not.toBeNull();
    await page.mouse.move((region?.x ?? 0) + (region?.width ?? 0) / 2, (region?.y ?? 0) + (region?.height ?? 0) / 2);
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
 * At zoom 16 a tile covers about 2000 px, and the wide view at zoom 12.5 has already asked for every
 * tile within several tiles of the centre, so a new URL needs a long pan. It is one drag held down and
 * moved on past the window's edge, not a drag per step: headless Chromium renders in software and every
 * mouse event costs a frame (measured 2026-12-04: 290 s with a 14-event drag per 1000 px).
 */
const PAN_PIXELS = 1000;
const MAX_PAN_STEPS = 24;
// The controller takes the first move as the start of the drag, so its distance does not pan.
const DRAG_START_PIXELS = 10;
/*
 * A wheel notch this large zooms by almost one level, the most one event can, so a long zoom takes
 * about 4 frames where WHEEL_STEP takes about 7.
 */
const LONG_WHEEL_STEP = 300;

type FetchEvent = readonly [kind: "request" | "response" | "failed", url: string];

/*
 * What the page's own thread asked the map origin for, under the layer's tile path: a request for a
 * URL whose response has already arrived is a refetch (a request aborted before its response is not
 * one). The count is taken from window.fetch, not from Playwright's request events: those also carry
 * the fetches of workers, and the basemap's MapLibre worker reads the same tile URLs, with a cache of
 * its own that says nothing about the building layer's.
 */
const watchBuildingTiles = async (page: Page, origin: string) => {
    await page.addInitScript(() => {
        const events: FetchEvent[] = [];
        (window as unknown as { __fetchEvents: FetchEvent[] }).__fetchEvents = events;
        const original = window.fetch.bind(window);
        window.fetch = (input, init) => {
            const url = input instanceof Request ? input.url : new URL(input, location.href).href;
            events.push(["request", url]);
            const response = original(input, init);
            response.then(
                () => events.push(["response", url]),
                () => events.push(["failed", url]),
            );
            return response;
        };
    });
    return async () => {
        const events = await page.evaluate(() => (window as unknown as { __fetchEvents: FetchEvent[] }).__fetchEvents);
        const requested = new Set<string>();
        const completed = new Set<string>();
        const refetched: string[] = [];
        let requestCount = 0;
        let pending = 0;
        for (const [kind, url] of events.filter(([, url]) => isBuildingTileUrl(url, origin))) {
            pending += kind === "request" ? 1 : -1;
            if (kind === "request") {
                requestCount += 1;
                requested.add(url);
                if (completed.has(url)) {
                    refetched.push(url);
                }
            } else if (kind === "response") {
                completed.add(url);
            }
        }
        return { requestCount, pending, distinctRequested: requested.size, completedCount: completed.size, refetched };
    };
};

type ReadBuildingTiles = Awaited<ReturnType<typeof watchBuildingTiles>>;

// NaN equals nothing, so a poll with a fetch still in flight is never quiet.
const settledRequestCount = (read: ReadBuildingTiles) => async (): Promise<number> => {
    const tiles = await read();
    return tiles.pending === 0 ? tiles.requestCount : Number.NaN;
};

const zoomIntoTileWindow = async (page: Page, zoomOutStep = WHEEL_STEP): Promise<void> => {
    await wheelUntilZoom(page, zoomOutStep, (zoom) => zoom <= TILE_WINDOW_TOP_ZOOM);
    await wheelUntilZoom(page, -FINE_WHEEL_STEP, (zoom) => zoom >= BELOW_TILE_MINIMUM_ZOOM);
};

const panUntilNewTile = async (page: Page, read: ReadBuildingTiles): Promise<void> => {
    const region = await page.getByRole("region", { name: "Vehicle map" }).boundingBox();
    expect(region, "the map region has a box").not.toBeNull();
    const centreX = (region?.x ?? 0) + (region?.width ?? 0) / 2;
    const centreY = (region?.y ?? 0) + (region?.height ?? 0) / 2;
    const before = (await read()).distinctRequested;
    await page.mouse.move(centreX, centreY);
    await page.mouse.down();
    await page.mouse.move(centreX - DRAG_START_PIXELS, centreY);
    for (let step = 1; step <= MAX_PAN_STEPS; step += 1) {
        await page.mouse.move(centreX - DRAG_START_PIXELS - step * PAN_PIXELS, centreY);
        await afterTwoAnimationFrames(page);
        if ((await read()).distinctRequested > before) {
            await page.mouse.up();
            // A wheel event outside the window zooms nothing; the zoom out that follows is anchored here.
            await page.mouse.move(centreX - PAN_PIXELS / 2, centreY);
            return;
        }
    }
    throw new Error(`no new tile URL was requested in ${String(MAX_PAN_STEPS)} steps of ${String(PAN_PIXELS)} px`);
};

test.describe("console on nonprod", () => {
    test("the building tiles are parsed by the bundled worker while the page zooms across level 14", async ({
        page,
    }) => {
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 240_000);
        const workerUrls: string[] = [];
        const consoleTexts: string[] = [];
        const pageErrors: string[] = [];
        let tileRequests = 0;
        page.on("worker", (worker) => {
            workerUrls.push(worker.url());
            worker.on("console", (message) => consoleTexts.push(message.text()));
        });
        page.on("pageerror", (error) => pageErrors.push(error.message));
        page.on("console", (message) => consoleTexts.push(message.text()));
        page.on("request", (pageRequest) => {
            tileRequests += isBuildingTileUrl(pageRequest.url(), MAP_ORIGIN) ? 1 : 0;
        });
        await page.addInitScript(() => {
            const violations: string[] = [];
            (window as unknown as { __violations: string[] }).__violations = violations;
            document.addEventListener("securitypolicyviolation", (event) => {
                violations.push(`${event.violatedDirective} blocked ${event.blockedURI}`);
            });
        });
        const firstTile = page.waitForResponse((response) => isBuildingTileUrl(response.url(), MAP_ORIGIN), {
            timeout: 30_000,
        });
        await openConsoleAndWaitForMap(page);
        await firstTile;

        await moveToMapCentre(page);
        await wheelUntilZoom(page, WHEEL_STEP, (zoom) => zoom < BELOW_TILE_MINIMUM_ZOOM);
        await wheelUntilZoom(page, -WHEEL_STEP, (zoom) => zoom >= PAST_LEVEL_14_ZOOM);
        await waitUntilTileRequestsAreQuiet(() => tileRequests);

        const violations = await page.evaluate(() => (window as unknown as { __violations: string[] }).__violations);
        const pageOrigin = new URL(page.url()).origin;
        expect
            .soft(
                workerUrls.filter((workerUrl) => isBundledMvtWorker(workerUrl, pageOrigin)),
                `a worker from the page's own origin at /assets/mvt-worker-*.js; workers seen: ${workerUrls.join(", ")}`,
            )
            .not.toEqual([]);
        expect.soft(violations, "Content-Security-Policy violations (directive and blocked URI)").toEqual([]);
        expect.soft(pageErrors, "page errors while the page zooms").toEqual([]);
        expect
            .soft(
                consoleTexts.filter((text) =>
                    /Content.Security.Policy|Failed to load worker|importScripts/i.test(text),
                ),
                "console messages (page or worker) about a refused policy or a worker that failed to load",
            )
            .toEqual([]);
    });

    test("a building tile already received is not requested again after zooming in, panning and zooming out", async ({
        page,
    }) => {
        /*
         * Measured 2026-12-04: 1.2 min on an idle host. Every zoom and pan frame is rendered in software,
         * and the same steps took 8.4 min before they were shortened, on a host busy with other work, so
         * the limit leaves about four times the idle figure.
         */
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 240_000);
        const read = await watchBuildingTiles(page, MAP_ORIGIN);
        const quiet = () => waitUntilTileRequestsAreQuiet(settledRequestCount(read));
        await openConsoleAndWaitForMap(page);
        await moveToMapCentre(page);
        await quiet();

        await zoomIntoTileWindow(page);
        await quiet();
        await wheelUntilZoom(page, -LONG_WHEEL_STEP, (zoom) => zoom >= ZOOMED_IN_ZOOM);
        await quiet();
        // A tile created now is the moment deck.gl resizes its cache.
        await panUntilNewTile(page, read);
        await quiet();
        const completedBeforeZoomingOut = (await read()).completedCount;
        await zoomIntoTileWindow(page, LONG_WHEEL_STEP);
        await quiet();
        const { refetched } = await read();

        expect(completedBeforeZoomingOut, "tiles received before the second zoom out").toBeGreaterThan(0);
        expect(refetched, `${String(refetched.length)} tile URLs requested again after their response`).toEqual([]);
    });
});
