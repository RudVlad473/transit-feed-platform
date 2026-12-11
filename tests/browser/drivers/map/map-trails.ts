import { type JSHandle, type Page } from "@playwright/test";

/** One item of the trails layer's data: an unbroken run of two or more points of one vehicle. */
export type DrawnTrail = {
    key: string;
    path: [number, number][];
    eventSeconds: number[];
};

/** One item of the halts layer's data: where a vehicle is halted, and between which playhead times. */
export type DrawnHaltRing = {
    key: string;
    /** `[longitude, latitude]`, as the layer reads it. */
    position: [number, number];
    startSeconds: number;
    endSeconds: number;
};

type DeckLayer = {
    id?: string;
    props: { data?: unknown };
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
 * The data of one layer, or without a layer id the ids of all layers in drawing order.
 * Null when the instance or the named layer is not reachable.
 */
const readDeck = async (page: Page, layerId?: string): Promise<unknown> => {
    const deck = await findDeck(page);
    try {
        return await deck.evaluate((instance, id) => {
            const layers = instance?.props?.layers;
            if (!layers) {
                return null;
            }
            if (!id) {
                return layers.map((layer) => layer?.id);
            }
            return layers.find((candidate) => candidate?.id === id)?.props.data ?? null;
        }, layerId);
    } finally {
        await deck.dispose();
    }
};

export const readLayerIds = async (page: Page): Promise<string[] | null> => (await readDeck(page)) as string[] | null;

const readLayerData = async <Item>(page: Page, layerId: string): Promise<Item[] | null> =>
    (await readDeck(page, layerId)) as Item[] | null;

export const readMapTrails = async (page: Page): Promise<DrawnTrail[] | null> => {
    const trails = await readLayerData<DrawnTrail>(page, "trails");
    return trails?.map(({ key, path, eventSeconds }) => ({ key, path, eventSeconds })) ?? null;
};

export const readHaltRings = async (page: Page): Promise<DrawnHaltRing[] | null> => {
    const rings = await readLayerData<DrawnHaltRing>(page, "halts");
    return (
        rings?.map(({ key, position, startSeconds, endSeconds }) => ({ key, position, startSeconds, endSeconds })) ??
        null
    );
};
