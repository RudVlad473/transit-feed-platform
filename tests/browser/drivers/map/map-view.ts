import { type JSHandle, type Page } from "@playwright/test";

/** The part of the MapLibre instance that is read here; the object itself has the whole of it. */
type MapLibre = {
    getPitch: () => number;
    getBearing: () => number;
    getZoom: () => number;
    on: (type: "move", listener: () => void) => void;
};

type ReactFiber = {
    child?: ReactFiber | null;
    sibling?: ReactFiber | null;
    return?: ReactFiber | null;
    memoizedProps?: { value?: { map?: Partial<MapLibre> } } | null;
};

/*
 * The map instance, without production code to expose it: react-map-gl puts it in a context value
 * held by the fiber tree under the container element, which is read here through React's own
 * property on the DOM node.
 */
const findMap = async (page: Page): Promise<JSHandle<MapLibre | null>> =>
    page.evaluateHandle(() => {
        const container = document.querySelector(".maplibregl-map");
        const key = container ? Object.keys(container).find((name) => name.startsWith("__reactFiber$")) : undefined;
        if (!container || !key) {
            return null;
        }
        const seen = new Set<ReactFiber>();
        const queue: (ReactFiber | null | undefined)[] = [(container as unknown as Record<string, ReactFiber>)[key]];
        while (queue.length > 0) {
            const fiber = queue.shift();
            if (!fiber || seen.has(fiber)) {
                continue;
            }
            seen.add(fiber);
            const map = fiber.memoizedProps?.value?.map;
            if (map?.getPitch && map.getZoom) {
                return map as MapLibre;
            }
            queue.push(fiber.child, fiber.sibling, fiber.return);
        }
        return null;
    });

/** How the basemap is looked at, or null while the map is not there. */
export const readMapView = async (page: Page): Promise<{ pitch: number; bearing: number; zoom: number } | null> => {
    const handle = await findMap(page);
    try {
        return await handle.evaluate(
            (map) => map && { pitch: map.getPitch(), bearing: map.getBearing(), zoom: map.getZoom() },
        );
    } finally {
        await handle.dispose();
    }
};

/** Returns a reading of the pitch after each move of the map from now on. */
export const watchMapPitches = async (page: Page): Promise<() => Promise<number[]>> => {
    const handle = await findMap(page);
    const pitches = await handle.evaluateHandle((map) => {
        const seen: number[] = [];
        map?.on("move", () => seen.push(map.getPitch()));
        return seen;
    });
    return () => pitches.jsonValue();
};
