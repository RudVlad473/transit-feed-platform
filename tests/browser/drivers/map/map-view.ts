import { type Page } from "@playwright/test";

type ReactFiber = {
    child?: ReactFiber | null;
    sibling?: ReactFiber | null;
    return?: ReactFiber | null;
    memoizedProps?: { value?: { map?: { getPitch?: () => number; getZoom?: () => number } } } | null;
};

/*
 * The map instance, without production code to expose it: react-map-gl puts it in a context value
 * held by the fiber tree under the container element, which is read here through React's own
 * property on the DOM node.
 */
export const readMapView = async (page: Page): Promise<{ pitch: number; zoom: number } | null> =>
    page.evaluate(() => {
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
                return { pitch: map.getPitch(), zoom: map.getZoom() };
            }
            queue.push(fiber.child, fiber.sibling, fiber.return);
        }
        return null;
    });
