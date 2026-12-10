import { FIRST_LOAD_TIMEOUT_MS } from "../../drivers/console-page";
import { waitForVectorTile } from "../../drivers/map-tiles";
import { openConsoleAndWaitForMap } from "../../dsl/console";
import { expect, test } from "../../fixtures";

/*
 * These cases need the nonprod cluster, which reads only the test broker
 * (`scripts/cluster/cluster.fish run`).
 * Expected values come from ADR 0011 (attribution), ADR 0010 and the contracts, never from a run.
 */

// A retry would publish a second time and could hide a failure.
test.describe.configure({ retries: 0 });

const ATTRIBUTION = "OpenFreeMap © OpenMapTiles Data from OpenStreetMap";

test.describe("console on nonprod", () => {
    test("attribution is visible in full", async ({ consolePage }) => {
        await consolePage.load();
        const attribution = consolePage.findMapText(ATTRIBUTION);
        await expect(attribution).toBeVisible({ timeout: 30_000 });
        /*
         * toHaveText normalises whitespace, so the three links and their spaces compare as one line.
         * The full text is shown as text, not behind a button.
         */
        await expect(attribution).toHaveText(ATTRIBUTION);
    });

    test("the map canvas appears", async ({ page, consolePage }, testInfo) => {
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 60_000);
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
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 30_000);
        await openConsoleAndWaitForMap(consolePage);

        const view = await consolePage.readMapView();

        expect(view, "the map instance is reachable through the React fiber tree").not.toBeNull();
        // The pitch and zoom of deck.gl's trips example.
        expect.soft(view?.pitch, "pitch of the first view").toBe(45);
        expect.soft(view?.zoom, "zoom of the first view").toBe(13);
    });

    test("the attribution links are not covered by the map canvas", async ({ consolePage }) => {
        await consolePage.load();
        await expect(consolePage.findMapLink("OpenFreeMap")).toBeVisible({ timeout: 30_000 });
        /*
         * The element at the link's centre must be the link or inside it: a canvas laid over the
         * attribution (the deck.gl canvas above the map's controls) would be returned instead.
         */
        const box = await consolePage.readMapLinkBox("OpenFreeMap");
        expect(box, "the first attribution link has a box").not.toBeNull();
        const hit = await consolePage.describeElementAt(
            (box?.x ?? 0) + (box?.width ?? 0) / 2,
            (box?.y ?? 0) + (box?.height ?? 0) / 2,
        );
        expect(hit, "what the page returns at the centre of the first attribution link").toMatch(/:link$/);
    });

    test("the trips layer is compiled in the page", async ({ consolePage }) => {
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 30_000);
        const readShaderSources = await consolePage.watchShaderSources();
        await openConsoleAndWaitForMap(consolePage);

        const sources = await readShaderSources();

        /*
         * The uniform block TripsLayer's shaders read (@deck.gl/geo-layers 9.4.2). It proves the layer
         * exists in the shipped bundle and initialises, not that a trail is visible or fades.
         */
        expect(sources.some((source) => source.includes("trips.currentTime"))).toBe(true);
        // The example draws no head marker. The halt ring (D-06) is the one marker layer the page adds.
        await expect
            .poll(() => consolePage.readLayerIds(), { message: "the page's layers, in drawing order" })
            .toEqual(["ground", "trails", "halts", "buildings"]);
    });
});
