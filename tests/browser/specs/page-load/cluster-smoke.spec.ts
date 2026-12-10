import { FIRST_LOAD_TIMEOUT_MS, mapCanvas, openConsoleAndWaitForMap, readMapView } from "../../drivers/console-map";
import { expect, MAP_ORIGIN, test } from "../../drivers/map-origin";
import { readLayerIds } from "../../drivers/map-trails";

/*
 * These cases need the nonprod cluster, which reads only the test broker
 * (`scripts/cluster/cluster.fish run`).
 * Expected values come from ADR 0011 (attribution), ADR 0010 and the contracts, never from a run.
 */

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const ATTRIBUTION = "OpenFreeMap © OpenMapTiles Data from OpenStreetMap";

test.describe("console on nonprod", () => {
    test("attribution is visible in full", async ({ page }) => {
        await page.goto("/");
        const attribution = page.getByRole("region", { name: "Vehicle map" }).getByText(ATTRIBUTION);
        await expect(attribution).toBeVisible({ timeout: 30_000 });
        /*
         * toHaveText normalises whitespace, so the three links and their spaces compare as one line.
         * The full text is shown as text, not behind a button.
         */
        await expect(attribution).toHaveText(ATTRIBUTION);
    });

    test("the map canvas appears", async ({ page }, testInfo) => {
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 60_000);
        /*
         * A blank basemap with a working canvas is what a blocked tile worker looks like, so the
         * check is that a vector tile (<z>/<x>/<y>.pbf, not a font glyph file) arrives from the map origin.
         * It has to be below zoom 14: the building layer asks for zoom 14 tiles without the basemap's worker.
         */
        const tile = page.waitForResponse(
            (response) => {
                const zoom = /\/(\d+)\/\d+\/\d+\.pbf(\?|$)/.exec(response.url())?.[1];
                return response.url().startsWith(`${MAP_ORIGIN}/`) && Number(zoom) < 14;
            },
            { timeout: 30_000 },
        );
        await page.goto("/");
        // The status is the saved file's own answer, so only the request is the page's behaviour.
        await tile;
        await expect(mapCanvas(page)).toBeAttached({ timeout: 30_000 });
        await page.screenshot({ path: testInfo.outputPath("map.png") });
    });

    test("the map opens at the trips example's view", async ({ page }) => {
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 30_000);
        await openConsoleAndWaitForMap(page);

        const view = await readMapView(page);

        expect(view, "the map instance is reachable through the React fiber tree").not.toBeNull();
        // The pitch and zoom of deck.gl's trips example.
        expect.soft(view?.pitch, "pitch of the first view").toBe(45);
        expect.soft(view?.zoom, "zoom of the first view").toBe(13);
    });

    test("the attribution links are not covered by the map canvas", async ({ page }) => {
        await page.goto("/");
        const link = page.getByRole("region", { name: "Vehicle map" }).getByRole("link", { name: "OpenFreeMap" });
        await expect(link).toBeVisible({ timeout: 30_000 });
        /*
         * The element at the link's centre must be the link or inside it: a canvas laid over the
         * attribution (the deck.gl canvas above the map's controls) would be returned instead.
         */
        const box = await link.boundingBox();
        expect(box, "the first attribution link has a box").not.toBeNull();
        const hit = await page.evaluate(
            ({ x, y }) => {
                const element = document.elementFromPoint(x, y);
                if (!element) {
                    return "none";
                }
                // The element's tag, id and class say what covers the link when it is not the link.
                const name = `${element.tagName.toLowerCase()}#${element.id}.${element.className}`;
                return `${name}:${element.closest("a") ? "link" : "other"}`;
            },
            { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + (box?.height ?? 0) / 2 },
        );
        expect(hit, "what the page returns at the centre of the first attribution link").toMatch(/:link$/);
    });

    test("the trips layer is compiled in the page", async ({ page }) => {
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 30_000);
        // Every shader source the page hands to WebGL, collected by a test-only wrapper.
        await page.addInitScript(() => {
            const sources: string[] = [];
            (window as unknown as { __shaderSources: string[] }).__shaderSources = sources;
            for (const context of [WebGL2RenderingContext, WebGLRenderingContext]) {
                // Read through Reflect: it is called below with the context as `this`, so a direct read is an unbound method.
                const original = Reflect.get(context.prototype, "shaderSource");
                context.prototype.shaderSource = function (shader: WebGLShader, source: string) {
                    sources.push(source);
                    original.call(this, shader, source);
                };
            }
        });
        await openConsoleAndWaitForMap(page);

        const sources = await page.evaluate(() => (window as unknown as { __shaderSources: string[] }).__shaderSources);

        /*
         * The uniform block TripsLayer's shaders read (@deck.gl/geo-layers 9.4.2). It proves the layer
         * exists in the shipped bundle and initialises, not that a trail is visible or fades.
         */
        expect(sources.some((source) => source.includes("trips.currentTime"))).toBe(true);
        // The example draws no head marker. The halt ring (D-06) is the one marker layer the page adds.
        await expect
            .poll(() => readLayerIds(page), { message: "the page's layers, in drawing order" })
            .toEqual(["ground", "trails", "halts", "buildings"]);
    });
});
