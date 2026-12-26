import { type ConsolePage } from "../../drivers/console/console-page";
import {
    createFreshVehicles,
    createPositionReport,
    createSentinelReports,
    getVehicleKey,
    publishScenario,
    type ScenarioMessage,
    type Vehicle,
} from "../../drivers/feed/publish-scenario";
import { countBuildingTileRequests } from "../../drivers/map/map-tiles";
import { waitForMap } from "../../dsl/console/accessibility";
import { ATTRIBUTION } from "../../dsl/console/attribution";
import { openConsole, STALE_TEXT, waitForTrail } from "../../dsl/console/console";
import { waitForQuiet } from "../../dsl/console/history";
import { QUIET_TIMEOUT_MS } from "../../dsl/console/staleness-waits";
import { expect, test } from "../../fixtures";

/*
 * The map's controls: Tactical map, the legend's Modes and Hide interface. What the map does is read from the rendered
 * map, not from the page's buttons.
 */

test.describe.configure({ retries: 0 });

// Above the zoom from which the 3D buildings are drawn.
const ZOOM_WITH_BUILDINGS = 14.2;
const WAITING_HEADING = "The history is not answering yet";
const FLAT = { pitch: 0, bearing: 0 };
/*
 * For what the map draws. This browser renders in software, down to a frame or two a second, the map changes only
 * with a frame, and a published report takes seconds to arrive.
 */
const DRAWN = { timeout: 30_000 };

// The page has one arrangement from 1152px and another below it; the second size is the design brief's phone.
const SIZES = [
    // "Go to" is on screen on the desktop and behind the readout on the phone.
    { name: "on a desktop", viewport: { width: 1280, height: 720 }, showGoTo: () => Promise.resolve() },
    {
        name: "on a phone",
        viewport: { width: 390, height: 844 },
        showGoTo: (consolePage: ConsolePage) => consolePage.openGoTo(),
    },
];
const BEFORE_HISTORY_HEADING = "This is before history begins";

/** The map's tilt and direction, to a tenth of a degree, or null while there is no basemap. */
const readTilt = async (consolePage: ConsolePage): Promise<{ pitch: number; bearing: number } | null> => {
    const view = await consolePage.readMapView();
    return view && { pitch: Math.round(view.pitch * 10) / 10, bearing: Math.round(view.bearing * 10) / 10 };
};

/** Everything that turns a tilted map: a drag with the right button, and Shift with an arrow on both tab stops. */
const tryToTurn = async (consolePage: ConsolePage): Promise<void> => {
    await consolePage.turnMapByRightDrag();
    for (const stop of ["deck", "basemap"] as const) {
        await consolePage.pressKeyOnMap(stop, "Shift+ArrowLeft");
        await consolePage.pressKeyOnMap(stop, "Shift+ArrowUp");
    }
    // The map follows its deck a frame or more later, and nothing tells that it will not.
    await consolePage.observeFor(3000);
};

/** A bus, which opens the way for the live stream, and a tram beside it, each with a trail of two points. */
const createBusAndTramReports = (bus: Vehicle, tram: Vehicle): ScenarioMessage[] => [
    ...createSentinelReports(bus),
    createPositionReport("tram-1", tram, 2, 60.17, 24.948),
    createPositionReport("tram-2", tram, 0, 60.17045, 24.948),
];

/** Which of the given Vehicles have a trail on the map. */
const readDrawnOf = async (consolePage: ConsolePage, keys: readonly string[]): Promise<string[]> => {
    const drawn = new Set((await consolePage.readTrails())?.map((trail) => trail.key));
    return keys.filter((key) => drawn.has(key));
};

const readPath = async (consolePage: ConsolePage, key: string) =>
    (await consolePage.readTrails())?.find((trail) => trail.key === key)?.path;

for (const { name, viewport, showGoTo } of SIZES) {
    test.describe(name, () => {
        test.use({ viewport });

        test("Tactical map gives a flat map that nothing turns, and gives the tilted one back", async ({
            consolePage,
            page,
        }) => {
            const countTileRequests = countBuildingTileRequests(page);
            await openConsole(consolePage);
            await waitForMap(consolePage);
            await consolePage.zoomInTo(ZOOM_WITH_BUILDINGS);
            await expect.poll(() => consolePage.readBuildingsVisible()).toBe(true);
            // The keys and the drag do turn the tilted map, so that their doing nothing below means something.
            await consolePage.pressKeyOnMap("deck", "Shift+ArrowLeft");
            await expect.poll(() => readTilt(consolePage), DRAWN).toEqual({ pitch: 45, bearing: -15 });
            await consolePage.turnMapByRightDrag();
            await expect.poll(async () => (await readTilt(consolePage))?.bearing, DRAWN).not.toBe(-15);
            const tilted = await readTilt(consolePage);
            expect(tilted?.pitch, "the drag tilts too").not.toBe(45);
            // Let the tiles of this view arrive.
            await consolePage.observeFor(3000);
            const tilesAsked = countTileRequests();
            expect(tilesAsked, "the counter sees the building tiles").toBeGreaterThan(0);

            await consolePage.tacticalMap.click();

            await expect(consolePage.tacticalMap).toHaveAttribute("aria-pressed", "true");
            await expect.poll(() => readTilt(consolePage), DRAWN).toEqual(FLAT);
            await expect.poll(() => consolePage.readBuildingsVisible()).toBe(false);
            await tryToTurn(consolePage);
            expect(await readTilt(consolePage)).toEqual(FLAT);

            await consolePage.tacticalMap.click();

            await expect(consolePage.tacticalMap).toHaveAttribute("aria-pressed", "false");
            await expect.poll(() => readTilt(consolePage), DRAWN).toEqual(tilted);
            await expect.poll(() => consolePage.readBuildingsVisible()).toBe(true);
            // A layer the switch had dropped would ask for its tiles again.
            await consolePage.observeFor(3000);
            expect(countTileRequests()).toBe(tilesAsked);
        });

        test("a Mode turned off in the legend leaves the map, and comes back with its whole trail", async ({
            consolePage,
        }, testInfo) => {
            const [bus, other] = createFreshVehicles(2) as [Vehicle, Vehicle];
            const tram: Vehicle = { ...other, mode: "tram" };
            const keys = [getVehicleKey(bus), getVehicleKey(tram)];
            await openConsole(consolePage);
            await publishScenario(testInfo, { messages: createBusAndTramReports(bus, tram) });
            await expect.poll(() => readDrawnOf(consolePage, keys), DRAWN).toEqual(keys);
            const tramPath = await readPath(consolePage, getVehicleKey(tram));
            const tramToggle = consolePage.findModeToggle("Tram");

            await tramToggle.press("Space");

            await expect(tramToggle).toHaveAttribute("aria-pressed", "false");
            await expect.poll(() => readDrawnOf(consolePage, keys), DRAWN).toEqual([getVehicleKey(bus)]);

            await tramToggle.click();

            await expect.poll(() => readDrawnOf(consolePage, keys), DRAWN).toEqual(keys);
            expect(await readPath(consolePage, getVehicleKey(tram))).toEqual(tramPath);

            // In a past view that has no picture yet the last frame stays, and the choice still holds for it.
            await waitForQuiet(consolePage);
            await consolePage.pressTimeButton("Back 10 seconds");
            await expect(consolePage.findHeading(WAITING_HEADING)).toBeVisible();
            await tramToggle.click();

            await expect.poll(() => readDrawnOf(consolePage, keys), DRAWN).toEqual([getVehicleKey(bus)]);
            await expect(consolePage.findHeading(WAITING_HEADING), "still without a picture").toBeVisible();
        });

        test("Hide interface leaves the notices and the way back, and loses nothing typed", async ({ consolePage }) => {
            const hide = consolePage.findButton("Hide interface");
            const show = consolePage.findButton("Show interface");
            const panel = consolePage.findHeading(BEFORE_HISTORY_HEADING);
            await openConsole(consolePage);
            await waitForMap(consolePage);
            await expect(consolePage.banner).toHaveText(STALE_TEXT, { timeout: QUIET_TIMEOUT_MS });
            await showGoTo(consolePage);
            await consolePage.typeGoToTime("11:22:33");

            await hide.press("Enter");

            await expect(show).toBeFocused();
            await expect(consolePage.banner).toHaveText(STALE_TEXT);
            await expect(consolePage.findText(ATTRIBUTION)).toBeVisible();
            await show.press("Enter");
            await expect(hide).toBeFocused();
            expect(await consolePage.readGoToTime()).toBe("11:22:33");

            // A past view's panel is not the interface's: it stays, and its button works.
            await consolePage.goToOldestDay("00:00:00");
            await expect(panel).toBeVisible();
            await hide.press("Enter");
            await expect(panel).toBeVisible();
            await consolePage.pressPanelButton("Go to start of history");

            await expect(panel).toBeHidden();
            // The time track is hidden with the interface, so the way back has the focus.
            await expect(show).toBeFocused();
        });
    });
}

test("a map made flat before its basemap has arrived is flat when it comes", async ({ consolePage }) => {
    const releaseStyle = await consolePage.holdBasemapStyle();
    await consolePage.load();
    await consolePage.tacticalMap.click();
    expect(await consolePage.readMapView(), "no basemap yet").toBeNull();

    releaseStyle();

    await expect.poll(() => readTilt(consolePage), DRAWN).toEqual(FLAT);
    await tryToTurn(consolePage);
    expect(await readTilt(consolePage)).toEqual(FLAT);
});

test("a map made flat while a past moment has no picture loses its buildings", async ({ consolePage }, testInfo) => {
    const [sentinel] = createFreshVehicles(1) as [Vehicle];
    await openConsole(consolePage);
    await publishScenario(testInfo, { messages: createSentinelReports(sentinel) });
    await waitForTrail(consolePage, getVehicleKey(sentinel));
    await consolePage.zoomInTo(ZOOM_WITH_BUILDINGS);
    await expect.poll(() => consolePage.readBuildingsVisible()).toBe(true);
    await waitForQuiet(consolePage);
    // Nothing this new is recorded yet, so the moment is refused and there is no picture of it.
    await consolePage.pressTimeButton("Back 10 seconds");
    await expect(consolePage.findHeading(WAITING_HEADING)).toBeVisible();

    await consolePage.tacticalMap.click();

    await expect.poll(() => consolePage.readBuildingsVisible()).toBe(false);
    await expect(consolePage.findHeading(WAITING_HEADING), "still without a picture").toBeVisible();
});

test("with reduced motion the map is flat at once, without passing through a tilt", async ({ consolePage }) => {
    await consolePage.askForReducedMotion();
    await openConsole(consolePage);
    await waitForMap(consolePage);
    const readPitches = await consolePage.watchMapPitches();

    await consolePage.tacticalMap.click();

    await expect.poll(() => readTilt(consolePage), DRAWN).toEqual(FLAT);
    const pitches = await readPitches();
    expect(pitches, "the change was seen").toContain(0);
    // The starting tilt itself may be reported once more: a resize of the map counts as a move.
    expect(pitches.filter((pitch) => pitch > 0 && pitch < 45)).toEqual([]);
});
