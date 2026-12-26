import { type Page } from "@playwright/test";

import { readMapView } from "./map-view";

// What a visitor does to the map with a pointer.

export type Point = { x: number; y: number };

const MAX_WHEEL_STEPS = 60;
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

export const movePointer = async (page: Page, { x, y }: Point): Promise<void> => {
    await page.mouse.move(x, y);
};

/*
 * A drag with the right button, to the left and down, which turns the map's bearing and pitch where turning is
 * allowed.
 */
export const dragWithRightButton = async (page: Page, from: Point): Promise<void> => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(from.x - DRAG_START_PIXELS, from.y);
    await page.mouse.move(from.x - 100, from.y + 60, { steps: 4 });
    await page.mouse.up({ button: "right" });
    await afterTwoAnimationFrames(page);
};

/** Turns the wheel by `deltaY` until the map's zoom is one that `done` accepts. */
export const wheelUntilZoom = async (page: Page, deltaY: number, done: (zoom: number) => boolean): Promise<void> => {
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

/** Drags the map from `centre` to the left until `countTiles` counts more than it did before the drag. */
export const panUntilNewTile = async (page: Page, centre: Point, countTiles: () => Promise<number>): Promise<void> => {
    const before = await countTiles();
    await page.mouse.move(centre.x, centre.y);
    await page.mouse.down();
    await page.mouse.move(centre.x - DRAG_START_PIXELS, centre.y);
    for (let step = 1; step <= MAX_PAN_STEPS; step += 1) {
        await page.mouse.move(centre.x - DRAG_START_PIXELS - step * PAN_PIXELS, centre.y);
        await afterTwoAnimationFrames(page);
        if ((await countTiles()) > before) {
            await page.mouse.up();
            // A wheel event outside the window zooms nothing; the zoom out that follows is anchored here.
            await page.mouse.move(centre.x - PAN_PIXELS / 2, centre.y);
            return;
        }
    }
    throw new Error(`no new tile URL was requested in ${String(MAX_PAN_STEPS)} steps of ${String(PAN_PIXELS)} px`);
};
