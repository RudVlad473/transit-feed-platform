import { type Page, type Response } from "@playwright/test";

import { MAP_ORIGIN } from "./map-origin";

// The tiles the page asks the map origin for.

const BUILDING_TILE_PREFIX = "/planet/";
const isBuildingTileUrl = (url: string): boolean =>
    url.startsWith(`${MAP_ORIGIN}${BUILDING_TILE_PREFIX}`) && /\.pbf(\?|$)/.test(url);

/**
 * Resolves when a vector tile (<z>/<x>/<y>.pbf, not a font glyph file) of a zoom that `isWanted` accepts
 * arrives from the map origin. To be called before what makes the page ask for it.
 */
export const waitForVectorTile = (
    page: Page,
    isWanted: (zoom: number) => boolean,
    timeoutMs: number,
): Promise<Response> =>
    page.waitForResponse(
        (response) => {
            const zoom = /\/(\d+)\/\d+\/\d+\.pbf(\?|$)/.exec(response.url())?.[1];
            return response.url().startsWith(`${MAP_ORIGIN}/`) && isWanted(Number(zoom));
        },
        { timeout: timeoutMs },
    );

/** Resolves when a tile under the building layer's path arrives. To be called before the page asks for it. */
export const waitForBuildingTile = (page: Page, timeoutMs: number): Promise<Response> =>
    page.waitForResponse((response) => isBuildingTileUrl(response.url()), { timeout: timeoutMs });

/** Returns a reading of how many times the page or a worker of it has asked for a building tile from now on. */
export const countBuildingTileRequests = (page: Page): (() => number) => {
    let count = 0;
    page.on("request", (pageRequest) => {
        count += isBuildingTileUrl(pageRequest.url()) ? 1 : 0;
    });
    return () => count;
};

type FetchEvent = readonly [kind: "request" | "response" | "failed", url: string];

/*
 * Returns a reading of the building tiles the page's own thread has asked for. To be called before the page is loaded.
 *
 * A request for a URL whose response has already arrived is a refetch (a request aborted before its response
 * is not one). The count is taken from window.fetch, not from Playwright's request events: those also carry
 * the fetches of workers, and the basemap's MapLibre worker reads the same tile URLs, with a cache of
 * its own that says nothing about the building layer's.
 */
export const watchBuildingTiles = async (page: Page) => {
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
        for (const [kind, url] of events.filter(([, url]) => isBuildingTileUrl(url))) {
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

export type ReadBuildingTiles = Awaited<ReturnType<typeof watchBuildingTiles>>;
