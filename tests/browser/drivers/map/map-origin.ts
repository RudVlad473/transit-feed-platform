import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { type BrowserContext, expect, test as base } from "@playwright/test";

/*
 * The tests run only against the infrastructure they are given (the console and its test broker), so
 * the map origin is answered from the files in map-origin/ (their sources: map-origin/SOURCE.md) and
 * nothing else outside the console is answered at all.
 */

// ADR-tech-0011's map origin, a literal on purpose: not read from the project's own settings.
export const MAP_ORIGIN = "https://tiles.openfreemap.org";

/*
 * The tile path of the saved TileJSON. Every tile under it gets the one saved tile, because zoom and pan
 * ask for tiles no recording holds.
 */
const TILE_PATH = /^\/planet\/20261122_124456_pt\/\d+\/\d+\/\d+\.pbf$/;
const SAVED_TILE = { file: "helsinki-14-9326-4742.pbf", contentType: "application/vnd.mapbox-vector-tile" };
const SAVED_FILES = new Map([
    ["/styles/dark", { file: "style-dark.json", contentType: "application/json" }],
    ["/planet", { file: "planet-tilejson.json", contentType: "application/json" }],
    ["/sprites/ofm_f384/ofm.json", { file: "sprite.json", contentType: "application/json" }],
    ["/sprites/ofm_f384/ofm.png", { file: "sprite.png", contentType: "image/png" }],
]);

// A listed file that is not on disk is no answer either, so the failure names the URL.
const findSaved = (url: URL) => {
    if (url.origin !== MAP_ORIGIN) {
        return undefined;
    }
    const saved = TILE_PATH.test(url.pathname) ? SAVED_TILE : SAVED_FILES.get(url.pathname);
    if (!saved) {
        return undefined;
    }
    const path = fileURLToPath(new URL(`./map-origin/${saved.file}`, import.meta.url));
    return existsSync(path) ? { path, contentType: saved.contentType } : undefined;
};

/*
 * Where the page asks the console's server, which is not the page's own origin: the variable and the default of
 * the client's build (services/console-client/vite.config.ts). The default is the SSH tunnel to nonprod.
 */
// eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty variable is an unset one
export const API_ORIGIN = process.env.CONSOLE_API_ORIGIN || "http://127.0.0.1:18473";

/**
 * Answers the context's requests to the map origin from the saved files and aborts every other http or
 * https request that leaves the page's origin and the server's. Returns the list the aborted URLs are added to.
 */
export const routeMapOrigin = async (context: BrowserContext, baseURL: string | undefined): Promise<string[]> => {
    const consoleOrigins = new Set([new URL(String(baseURL)).origin, new URL(API_ORIGIN).origin]);
    const unrouted: string[] = [];
    await context.route(
        (url) => /^https?:$/.test(url.protocol) && !consoleOrigins.has(url.origin),
        async (route) => {
            const url = new URL(route.request().url());
            const saved = findSaved(url);
            if (!saved) {
                unrouted.push(url.href);
                await route.abort();
                return;
            }
            await route.fulfill({ ...saved, headers: { "access-control-allow-origin": "*" } });
        },
    );
    return unrouted;
};

/** Playwright's `test`, failing a test whose own context asked for anything the saved files do not hold. */
export const test = base.extend<{ internetIsolation: undefined }>({
    internetIsolation: [
        async ({ context, baseURL }, use) => {
            const unrouted = await routeMapOrigin(context, baseURL);
            await use(undefined);
            // A tile can still be on its way when the test ends and the context is closed under it.
            await context.unrouteAll({ behavior: "ignoreErrors" });
            expect(unrouted, "requests that left this machine's console and have no saved file").toEqual([]);
        },
        { auto: true },
    ],
});

export { expect };
