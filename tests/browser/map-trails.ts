import { type Page } from "@playwright/test";

/** One item of the trails layer's data: an unbroken run of two or more points of one vehicle. */
export type DrawnTrail = {
  key: string;
  path: [number, number][];
  eventSeconds: number[];
};

interface DeckLayer {
  id?: string;
  props: { data: DrawnTrail[] };
}

interface ReactFiber {
  return?: ReactFiber | null;
  ref?: { current?: { deck?: { props?: { layers?: (DeckLayer | null)[] } } } | null } | null;
}

// The deck instance, without production code to expose it: the map's container sits inside the
// DeckGL component, whose ref handle is on a fiber further up React's tree, reached through React's
// own property on the DOM node. Null when the instance or its trails layer is not reachable.
export async function readMapTrails(page: Page): Promise<DrawnTrail[] | null> {
  return page.evaluate(() => {
    const container = document.querySelector(".maplibregl-map");
    const property = container ? Object.keys(container).find((name) => name.startsWith("__reactFiber$")) : undefined;
    if (!container || !property) {
      return null;
    }
    let fiber: ReactFiber | null | undefined = (container as unknown as Record<string, ReactFiber>)[property];
    while (fiber && !fiber.ref?.current?.deck) {
      fiber = fiber.return;
    }
    const layer = fiber?.ref?.current?.deck?.props?.layers?.find((candidate) => candidate?.id === "trails");
    return layer ? layer.props.data.map(({ key, path, eventSeconds }) => ({ key, path, eventSeconds })) : null;
  });
}
