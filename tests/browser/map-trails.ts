import { expect, type Page } from "@playwright/test";

const STREAM_PATH = "/api/v1/vehicle-positions/stream";
const FIRST_LOAD_TIMEOUT_MS = 60_000;
const TRAIL_TIMEOUT_MS = 60_000;

/** One item of the trails layer's data: an unbroken run of two or more points of one vehicle. */
export type DrawnTrail = {
    key: string;
    path: [number, number][];
    eventSeconds: number[];
};

/** One item of the halts layer's data: where a vehicle is halted, and between which playhead times. */
export type DrawnHaltRing = {
    key: string;
    startSeconds: number;
    endSeconds: number;
};

type DeckLayer = {
    id?: string;
    props: { data?: unknown };
};

type ReactFiber = {
    return?: ReactFiber | null;
    ref?: { current?: { deck?: { props?: { layers?: (DeckLayer | null)[] } } } | null } | null;
};

/*
 * The deck instance, without production code to expose it: the map's container sits inside the
 * DeckGL component, whose ref handle is on a fiber further up React's tree, reached through React's
 * own property on the DOM node. Without a layer id the ids of all layers are read, in drawing order.
 * Null when the instance or the named layer is not reachable.
 */
const readDeck = async (page: Page, layerId?: string): Promise<unknown> =>
    page.evaluate((id) => {
        const container = document.querySelector(".maplibregl-map");
        const property = container
            ? Object.keys(container).find((name) => name.startsWith("__reactFiber$"))
            : undefined;
        if (!container || !property) {
            return null;
        }
        let fiber: ReactFiber | null | undefined = (container as unknown as Record<string, ReactFiber>)[property];
        while (fiber && !fiber.ref?.current?.deck) {
            fiber = fiber.return;
        }
        const layers = fiber?.ref?.current?.deck?.props?.layers;
        if (!layers) {
            return null;
        }
        if (!id) {
            return layers.map((layer) => layer?.id);
        }
        return layers.find((candidate) => candidate?.id === id)?.props.data ?? null;
    }, layerId);

export const readLayerIds = async (page: Page): Promise<string[] | null> => (await readDeck(page)) as string[] | null;

const readLayerData = async <Item>(page: Page, layerId: string): Promise<Item[] | null> =>
    (await readDeck(page, layerId)) as Item[] | null;

export const readMapTrails = async (page: Page): Promise<DrawnTrail[] | null> => {
    const trails = await readLayerData<DrawnTrail>(page, "trails");
    return trails?.map(({ key, path, eventSeconds }) => ({ key, path, eventSeconds })) ?? null;
};

export const readHaltRings = async (page: Page): Promise<DrawnHaltRing[] | null> => {
    const rings = await readLayerData<DrawnHaltRing>(page, "halts");
    return rings?.map(({ key, startSeconds, endSeconds }) => ({ key, startSeconds, endSeconds })) ?? null;
};

/** Opens the console and returns once its stream request was answered. */
export const openConsole = async (page: Page): Promise<void> => {
    const stream = page.waitForResponse((response) => new URL(response.url()).pathname === STREAM_PATH, {
        timeout: FIRST_LOAD_TIMEOUT_MS,
    });
    await page.goto("/");
    expect((await stream).status()).toBe(200);
};

export const waitForTrail = async (page: Page, key: string): Promise<void> => {
    await expect
        .poll(async () => (await readMapTrails(page))?.some((trail) => trail.key === key) ?? false, {
            message: `a trail of ${key} on the map`,
            timeout: TRAIL_TIMEOUT_MS,
        })
        .toBe(true);
};
