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

/** Opens the console and returns once its stream request was answered. */
export async function openConsole(page: Page): Promise<void> {
  const stream = page.waitForResponse((response) => new URL(response.url()).pathname === STREAM_PATH, {
    timeout: FIRST_LOAD_TIMEOUT_MS,
  });
  await page.goto("/");
  expect((await stream).status()).toBe(200);
}

export async function waitForTrail(page: Page, key: string): Promise<void> {
  await expect
    .poll(async () => (await readMapTrails(page))?.some((trail) => trail.key === key) ?? false, {
      message: `a trail of ${key} on the map`,
      timeout: TRAIL_TIMEOUT_MS,
    })
    .toBe(true);
}
