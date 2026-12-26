import { type JSHandle, type Page } from "@playwright/test";

/** One item of the trails layer's data: an unbroken run of two or more points of one vehicle. */
export type DrawnTrail = {
    key: string;
    path: [number, number][];
    eventSeconds: number[];
};

/** The layer of the rings of halts running or just ended, and that of the past halts along the trails. */
export type RingLayerId = "halts" | "past-halts";

/** One item of a ring layer's data: where a vehicle halted, and between which playhead times. */
export type DrawnHaltRing = {
    key: string;
    /** `[longitude, latitude]`, as the layer reads it. */
    position: [number, number];
    startSeconds: number;
    endSeconds: number;
};

type DeckLayer = {
    id?: string;
    props: { data?: unknown; filterRange?: unknown; visible?: boolean };
};

/** The parts of the deck.gl instance that are read here; the object itself has the whole of it. */
export type Deck = { props?: { layers?: (DeckLayer | null)[] } };

type ReactFiber = {
    return?: ReactFiber | null;
    ref?: { current?: { deck?: Deck } | null } | null;
};

/*
 * The deck instance, without production code to expose it: the map's container sits inside the
 * DeckGL component, whose ref handle is on a fiber further up React's tree, reached through React's
 * own property on the DOM node. The handle holds null when the instance is not reachable.
 */
export const findDeck = async (page: Page): Promise<JSHandle<Deck | null>> =>
    page.evaluateHandle(() => {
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
        return fiber?.ref?.current?.deck ?? null;
    });

/*
 * One prop of one layer, or without a layer the ids of all layers in drawing order.
 * Null when the instance or the named layer is not reachable.
 */
const readDeck = async (
    page: Page,
    layer?: { id: string; prop: "data" | "filterRange" | "visible" },
): Promise<unknown> => {
    const deck = await findDeck(page);
    try {
        return await deck.evaluate((instance, wanted) => {
            const layers = instance?.props?.layers;
            if (!layers) {
                return null;
            }
            if (!wanted) {
                return layers.map((candidate) => candidate?.id);
            }
            return layers.find((candidate) => candidate?.id === wanted.id)?.props[wanted.prop] ?? null;
        }, layer);
    } finally {
        await deck.dispose();
    }
};

export const readLayerIds = async (page: Page): Promise<string[] | null> => (await readDeck(page)) as string[] | null;

const readLayerData = async <Item>(page: Page, layerId: string): Promise<Item[] | null> =>
    (await readDeck(page, { id: layerId, prop: "data" })) as Item[] | null;

export const readMapTrails = async (page: Page): Promise<DrawnTrail[] | null> => {
    const trails = await readLayerData<DrawnTrail>(page, "trails");
    return trails?.map(({ key, path, eventSeconds }) => ({ key, path, eventSeconds })) ?? null;
};

export const readHaltRings = async (page: Page, layerId: RingLayerId): Promise<DrawnHaltRing[] | null> => {
    const rings = await readLayerData<DrawnHaltRing>(page, layerId);
    return (
        rings?.map(({ key, position, startSeconds, endSeconds }) => ({ key, position, startSeconds, endSeconds })) ??
        null
    );
};

/** Whether the 3D buildings are drawn, or null without their layer. */
export const readBuildingsVisible = async (page: Page): Promise<boolean | null> =>
    (await readDeck(page, { id: "buildings", prop: "visible" })) as boolean | null;

/** The span of playhead times that the past halts' layer shows an end from, as `[from, to]`. */
export const readPastHaltSpan = async (page: Page): Promise<[number, number] | null> =>
    (await readDeck(page, { id: "past-halts", prop: "filterRange" })) as [number, number] | null;
