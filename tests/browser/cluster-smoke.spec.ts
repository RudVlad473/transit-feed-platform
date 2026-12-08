import { type Page } from "@playwright/test";

import { expect, test } from "./map-origin";
import { readLayerIds } from "./map-trails";

// Every test is tagged @live: it needs the nonprod cluster (`scripts/cluster/cluster.fish deploy`)
// and the live HSL feed, which that cluster, always in test mode, does not carry. The default gate
// (no live network) does not run this suite.
// Expected values come from ADR 0011 (attribution), ADR 0010 and the contracts, never from a run.

const ATTRIBUTION = "OpenFreeMap © OpenMapTiles Data from OpenStreetMap";
// ADR-tech-0011's map origin, a literal on purpose: not read from the project's own settings.
const MAP_ORIGIN = "https://tiles.openfreemap.org";
const STREAM_PATH = "/api/v1/vehicle-positions/stream";
const FIRST_LOAD_TIMEOUT_MS = 60_000;
const OBSERVATION_MS = 30_000;

// deck.gl creates the canvas, so it has no role, label or test id to be selected by.
// eslint-disable-next-line playwright/no-raw-locators -- the one element the page does not mark itself
const mapCanvas = (page: Page) => page.getByRole("region", { name: "Vehicle map" }).locator("canvas").first();

// The page has no vehicle table to read data arrival from, so a loaded console is one whose stream
// request was answered and whose map canvas exists. That the stream carries vehicles is not seen here.
async function openConsoleAndWaitForMap(page: Page): Promise<void> {
  const stream = page.waitForResponse((response) => new URL(response.url()).pathname === STREAM_PATH, {
    timeout: FIRST_LOAD_TIMEOUT_MS,
  });
  await page.goto("/");
  expect((await stream).status()).toBe(200);
  await expect(mapCanvas(page)).toBeAttached({ timeout: 30_000 });
}

interface ReactFiber {
  child?: ReactFiber | null;
  sibling?: ReactFiber | null;
  return?: ReactFiber | null;
  memoizedProps?: { value?: { map?: { getPitch?: () => number; getZoom?: () => number } } } | null;
}

// The map instance, without production code to expose it: react-map-gl puts it in a context value
// held by the fiber tree under the container element, which is read here through React's own
// property on the DOM node.
async function readMapView(page: Page): Promise<{ pitch: number; zoom: number } | null> {
  return page.evaluate(() => {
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
}

// The building layer selects tiles from viewport zoom 12.5 upward (tile zoom is round(zoom + zoomOffset 1),
// and the layer's minZoom is 14: getTileIndices in @deck.gl/geo-layers), so a walk below 12.5 loads no
// tile and a walk to 15 is past tile level 14, the only level the layer asks for.
const BELOW_TILE_MINIMUM_ZOOM = 12.5;
const PAST_LEVEL_14_ZOOM = 15;
const MAX_WHEEL_STEPS = 60;
const WHEEL_STEP = 100;
const TILE_POLL_INTERVAL_MS = 2_000;

const BUILDING_TILE_PREFIX = "/planet/";
const isBuildingTileUrl = (url: string, origin: string): boolean =>
  url.startsWith(`${origin}${BUILDING_TILE_PREFIX}`) && /\.pbf(\?|$)/.test(url);

// The emitted file is mvt-worker-<hash>.js under /assets, on the page's own origin.
const isBundledMvtWorker = (workerUrl: string, pageOrigin: string): boolean => {
  const url = new URL(workerUrl);
  return url.origin === pageOrigin && /^\/assets\/mvt-worker(-[\w-]+)?\.js$/.test(url.pathname);
};

// Two animation frames let the controller apply the last pointer event before the view is read.
async function afterTwoAnimationFrames(page: Page): Promise<void> {
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
}

async function wheelUntilZoom(
  page: Page,
  deltaY: number,
  done: (zoom: number) => boolean,
): Promise<void> {
  let zoom = Number.NaN;
  for (let step = 0; step < MAX_WHEEL_STEPS; step += 1) {
    await afterTwoAnimationFrames(page);
    zoom = (await readMapView(page))?.zoom ?? Number.NaN;
    if (done(zoom)) {
      return;
    }
    await page.mouse.wheel(0, deltaY);
  }
  throw new Error(`the zoom did not reach its target in ${MAX_WHEEL_STEPS} wheel steps; last zoom read ${zoom}`);
}

async function moveToMapCentre(page: Page): Promise<void> {
  const region = await page.getByRole("region", { name: "Vehicle map" }).boundingBox();
  expect(region, "the map region has a box").not.toBeNull();
  await page.mouse.move((region?.x ?? 0) + (region?.width ?? 0) / 2, (region?.y ?? 0) + (region?.height ?? 0) / 2);
}

// Passes when the count has not changed between two polls, so a request still to be made has had time to appear.
async function waitUntilTileRequestsAreQuiet(count: () => number | Promise<number>): Promise<void> {
  let previous = -1;
  await expect
    .poll(
      async () => {
        const current = await count();
        const quiet = current === previous;
        previous = current;
        return quiet;
      },
      { message: "building tile requests stopped", intervals: [TILE_POLL_INTERVAL_MS], timeout: 60_000 },
    )
    .toBe(true);
}

// The window of viewport zoom where the layer has its fewest and still some tiles: 12.5 is the lowest
// zoom that selects any (see above), and the map is left within 0.4 of it.
const TILE_WINDOW_TOP_ZOOM = 12.9;
const FINE_WHEEL_STEP = 20;
// Zoom 16 selects about 4 tiles, so deck.gl's default cache cap (5 times the selection) is about 20.
const ZOOMED_IN_ZOOM = 16;
// At zoom 16 a tile covers about 2000 px, and the wide view at zoom 12.5 has already asked for every
// tile within several tiles of the centre, so a new URL needs a long pan. It is one drag held down and
// moved on past the window's edge, not a drag per step: headless Chromium renders in software and every
// mouse event costs a frame (measured 2026-12-04: 290 s with a 14-event drag per 1000 px).
const PAN_PIXELS = 1000;
const MAX_PAN_STEPS = 24;
// The controller takes the first move as the start of the drag, so its distance does not pan.
const DRAG_START_PIXELS = 10;
// A wheel notch this large zooms by almost one level, the most one event can, so a long zoom takes
// about 4 frames where WHEEL_STEP takes about 7.
const LONG_WHEEL_STEP = 300;

type FetchEvent = readonly [kind: "request" | "response" | "failed", url: string];

// What the page's own thread asked the map origin for, under the layer's tile path: a request for a
// URL whose response has already arrived is a refetch (a request aborted before its response is not
// one). The count is taken from window.fetch, not from Playwright's request events: those also carry
// the fetches of workers, and the basemap's MapLibre worker reads the same tile URLs, with a cache of
// its own that says nothing about the building layer's.
async function watchBuildingTiles(page: Page, origin: string) {
  await page.addInitScript(() => {
    const events: FetchEvent[] = [];
    (window as unknown as { __fetchEvents: FetchEvent[] }).__fetchEvents = events;
    const original = window.fetch;
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : new URL(input, location.href).href;
      events.push(["request", url]);
      const response = original.call(window, input, init);
      response.then(
        () => events.push(["response", url]),
        () => events.push(["failed", url]),
      );
      return response;
    };
  });
  return async () => {
    const events = await page.evaluate(
      () => (window as unknown as { __fetchEvents: FetchEvent[] }).__fetchEvents,
    );
    const requested = new Set<string>();
    const completed = new Set<string>();
    const refetched: string[] = [];
    let requestCount = 0;
    let pending = 0;
    for (const [kind, url] of events.filter(([, url]) => isBuildingTileUrl(url, origin))) {
      pending += kind === "request" ? 1 : -1;
      if (kind === "request") {
        requestCount += 1;
        requested.add(url);
        if (completed.has(url)) {
          refetched.push(url);
        }
      } else if (kind === "response") {
        completed.add(url);
      }
    }
    return { requestCount, pending, distinctRequested: requested.size, completedCount: completed.size, refetched };
  };
}

type ReadBuildingTiles = Awaited<ReturnType<typeof watchBuildingTiles>>;

// NaN equals nothing, so a poll with a fetch still in flight is never quiet.
const settledRequestCount = (read: ReadBuildingTiles) => async (): Promise<number> => {
  const tiles = await read();
  return tiles.pending === 0 ? tiles.requestCount : Number.NaN;
};

async function zoomIntoTileWindow(page: Page, zoomOutStep = WHEEL_STEP): Promise<void> {
  await wheelUntilZoom(page, zoomOutStep, (zoom) => zoom <= TILE_WINDOW_TOP_ZOOM);
  await wheelUntilZoom(page, -FINE_WHEEL_STEP, (zoom) => zoom >= BELOW_TILE_MINIMUM_ZOOM);
}

async function panUntilNewTile(page: Page, read: ReadBuildingTiles): Promise<void> {
  const region = await page.getByRole("region", { name: "Vehicle map" }).boundingBox();
  expect(region, "the map region has a box").not.toBeNull();
  const centreX = (region?.x ?? 0) + (region?.width ?? 0) / 2;
  const centreY = (region?.y ?? 0) + (region?.height ?? 0) / 2;
  const before = (await read()).distinctRequested;
  await page.mouse.move(centreX, centreY);
  await page.mouse.down();
  await page.mouse.move(centreX - DRAG_START_PIXELS, centreY);
  for (let step = 1; step <= MAX_PAN_STEPS; step += 1) {
    await page.mouse.move(centreX - DRAG_START_PIXELS - step * PAN_PIXELS, centreY);
    await afterTwoAnimationFrames(page);
    if ((await read()).distinctRequested > before) {
      await page.mouse.up();
      // A wheel event outside the window zooms nothing; the zoom out that follows is anchored here.
      await page.mouse.move(centreX - PAN_PIXELS / 2, centreY);
      return;
    }
  }
  throw new Error(`no new tile URL was requested in ${MAX_PAN_STEPS} steps of ${PAN_PIXELS} px`);
}

test.describe("console against the local cluster", () => {
  test("@live attribution is visible in full", async ({ page }) => {
    await page.goto("/");
    const attribution = page.getByRole("region", { name: "Vehicle map" }).getByText(ATTRIBUTION);
    await expect(attribution).toBeVisible({ timeout: 30_000 });
    // toHaveText normalises whitespace, so the three links and their spaces compare as one line.
    // The full text is shown as text, not behind a button.
    await expect(attribution).toHaveText(ATTRIBUTION);
  });

  test("@live the map canvas appears", async ({ page }, testInfo) => {
    test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 60_000);
    // A blank basemap with a working canvas is what a blocked tile worker looks like, so the
    // check is that a vector tile (<z>/<x>/<y>.pbf, not a font glyph file) arrives from the map origin.
    const tile = page.waitForResponse(
      (response) =>
        response.url().startsWith(`${MAP_ORIGIN}/`) && /\/\d+\/\d+\/\d+\.pbf(\?|$)/.test(response.url()),
      { timeout: 30_000 },
    );
    await page.goto("/");
    expect((await tile).status()).toBe(200);
    await expect(mapCanvas(page)).toBeAttached({ timeout: 30_000 });
    await page.screenshot({ path: testInfo.outputPath("map.png") });
  });

  test("@live the page contacts only console-server and the map origin", async ({
    page,
  }) => {
    test.setTimeout(FIRST_LOAD_TIMEOUT_MS + OBSERVATION_MS + 30_000);
    const requested: string[] = [];
    page.on("request", (pageRequest) => requested.push(pageRequest.url()));

    await openConsoleAndWaitForMap(page);
    // eslint-disable-next-line playwright/no-wait-for-timeout -- a fixed observation window of the live stream, not a wait for a condition
    await page.waitForTimeout(OBSERVATION_MS);

    const allowedOrigins = new Set([new URL(page.url()).origin, MAP_ORIGIN]);

    // data: and blob: URLs are not network requests.
    const network = requested.map((url) => new URL(url)).filter((url) => /^https?:$/.test(url.protocol));
    expect(network.length).toBeGreaterThan(0);
    const outsiders = [...new Set(network.map((url) => url.origin))].filter(
      (origin) => !allowedOrigins.has(origin),
    );
    expect(outsiders, "request origins outside the console-server and map origins").toEqual([]);

    for (const url of network) {
      expect(["9092", "8081"], `Kafka or registry port in ${url.href}`).not.toContain(url.port);
      expect(url.hostname, `internal host in ${url.href}`).not.toMatch(/kafka|schema-registry/);
    }
  });

  test("@live the response headers hold", async ({ page }) => {
    const response = await page.goto("/");
    expect(response).not.toBeNull();
    const headers = response?.headers() ?? {};
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["access-control-allow-origin"]).toBeUndefined();
  });

  test("@live the map opens at the trips example's view", async ({ page }) => {
    test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 30_000);
    await openConsoleAndWaitForMap(page);

    const view = await readMapView(page);

    expect(view, "the map instance is reachable through the React fiber tree").not.toBeNull();
    // The pitch and zoom of deck.gl's trips example.
    expect.soft(view?.pitch, "pitch of the first view").toBe(45);
    expect.soft(view?.zoom, "zoom of the first view").toBe(13);
  });

  test("@live the map zooms in under the pointer", async ({ page }, testInfo) => {
    test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 60_000);
    await openConsoleAndWaitForMap(page);
    const first = await readMapView(page);
    expect(first, "the map instance is reachable through the React fiber tree").not.toBeNull();
    const region = await page.getByRole("region", { name: "Vehicle map" }).boundingBox();
    expect(region, "the map region has a box").not.toBeNull();

    // The behaviour of the trips example's controller={true}: the wheel zooms the map in.
    await page.mouse.move((region?.x ?? 0) + (region?.width ?? 0) / 2, (region?.y ?? 0) + (region?.height ?? 0) / 2);
    for (let step = 0; step < 8; step += 1) {
      await page.mouse.wheel(0, -300);
    }

    await expect
      .poll(async () => (await readMapView(page))?.zoom ?? 0, { message: "zoom after eight wheel events up" })
      .toBeGreaterThan((first?.zoom ?? 0) + 1);
    await page.screenshot({ path: testInfo.outputPath("map-zoomed.png") });
  });

  test("@live deck.gl draws the buildings from the tile origin", async ({ page }) => {
    test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 30_000);
    // The dark style names backup_planet, so these two requests (the TileJSON and a tile under
    // /planet/) are deck.gl's MVTLayer's and not MapLibre's. The test cannot tell them apart if
    // OpenFreeMap renames either path.
    const tileJson = page.waitForResponse((response) => response.url() === `${MAP_ORIGIN}/planet`, {
      timeout: 30_000,
    });
    const tile = page.waitForResponse(
      (response) =>
        response.url().startsWith(`${MAP_ORIGIN}/planet/`) && /\.pbf(\?|$)/.test(response.url()),
      { timeout: 30_000 },
    );
    await page.goto("/");
    expect((await tileJson).status(), "the buildings' TileJSON").toBe(200);
    expect((await tile).status(), "a building tile").toBe(200);
  });

  test("@live the attribution links are not covered by the map canvas", async ({ page }) => {
    await page.goto("/");
    const link = page.getByRole("region", { name: "Vehicle map" }).getByRole("link", { name: "OpenFreeMap" });
    await expect(link).toBeVisible({ timeout: 30_000 });
    // The element at the link's centre must be the link or inside it: a canvas laid over the
    // attribution (the deck.gl canvas above the map's controls) would be returned instead.
    const box = await link.boundingBox();
    expect(box, "the first attribution link has a box").not.toBeNull();
    const hit = await page.evaluate(
      ({ x, y }) => {
        const element = document.elementFromPoint(x, y);
        if (!element) {
          return "none";
        }
        // The element's tag, id and class say what covers the link when it is not the link.
        const name = `${element.tagName.toLowerCase()}#${element.id}.${element.className}`;
        return `${name}:${element.closest("a") ? "link" : "other"}`;
      },
      { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + (box?.height ?? 0) / 2 },
    );
    expect(hit, "what the page returns at the centre of the first attribution link").toMatch(/:link$/);
  });

  test("@live the trips layer is compiled in the page", async ({ page }) => {
    test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 30_000);
    // Every shader source the page hands to WebGL, collected by a test-only wrapper.
    await page.addInitScript(() => {
      const sources: string[] = [];
      (window as unknown as { __shaderSources: string[] }).__shaderSources = sources;
      for (const context of [WebGL2RenderingContext, WebGLRenderingContext]) {
        const original = context.prototype.shaderSource;
        context.prototype.shaderSource = function (shader: WebGLShader, source: string) {
          sources.push(source);
          return original.call(this, shader, source);
        };
      }
    });
    await openConsoleAndWaitForMap(page);

    const sources = await page.evaluate(
      () => (window as unknown as { __shaderSources: string[] }).__shaderSources,
    );

    // The uniform block TripsLayer's shaders read (@deck.gl/geo-layers 9.4.2). It proves the layer
    // exists in the shipped bundle and initialises, not that a trail is visible or fades.
    expect(sources.some((source) => source.includes("trips.currentTime"))).toBe(true);
    // The example draws no head marker. The halt ring (D-06) is the one marker layer the page adds.
    await expect
      .poll(() => readLayerIds(page), { message: "the page's layers, in drawing order" })
      .toEqual(["ground", "trails", "halts", "buildings"]);
  });

  test("@live the trails run without a console error, page error or policy violation", async ({
    page,
  }, testInfo) => {
    test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 60_000);
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    const consoleWarnings: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") {
        consoleErrors.push(message.text());
      } else if (message.type() === "warning") {
        consoleWarnings.push(message.text());
      }
    });
    await page.addInitScript(() => {
      const violations: string[] = [];
      (window as unknown as { __violations: string[] }).__violations = violations;
      document.addEventListener("securitypolicyviolation", (event) => {
        violations.push(`${event.violatedDirective} blocked ${event.blockedURI}`);
      });
    });
    await openConsoleAndWaitForMap(page);

    // eslint-disable-next-line playwright/no-wait-for-timeout -- trails exist only after a few reports per vehicle, so the layer is left to run for a fixed window
    await page.waitForTimeout(20_000);
    const violations = await page.evaluate(
      () => (window as unknown as { __violations: string[] }).__violations,
    );
    await testInfo.attach("console-warnings", {
      body: consoleWarnings.join("\n"),
      contentType: "text/plain",
    });

    expect.soft(violations, "Content-Security-Policy violations (directive and blocked URI)").toEqual([]);
    expect.soft(pageErrors, "page errors while the trails animate").toEqual([]);
    expect.soft(consoleErrors, "console errors while the trails animate").toEqual([]);
  });

  test("@live the building tiles are parsed by the bundled worker while the page zooms across level 14", async ({
    page,
  }) => {
    test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 240_000);
    const workerUrls: string[] = [];
    const consoleTexts: string[] = [];
    const pageErrors: string[] = [];
    let tileRequests = 0;
    page.on("worker", (worker) => {
      workerUrls.push(worker.url());
      worker.on("console", (message) => consoleTexts.push(message.text()));
    });
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => consoleTexts.push(message.text()));
    page.on("request", (pageRequest) => {
      tileRequests += isBuildingTileUrl(pageRequest.url(), MAP_ORIGIN) ? 1 : 0;
    });
    await page.addInitScript(() => {
      const violations: string[] = [];
      (window as unknown as { __violations: string[] }).__violations = violations;
      document.addEventListener("securitypolicyviolation", (event) => {
        violations.push(`${event.violatedDirective} blocked ${event.blockedURI}`);
      });
    });
    const firstTile = page.waitForResponse((response) => isBuildingTileUrl(response.url(), MAP_ORIGIN), {
      timeout: 30_000,
    });
    await openConsoleAndWaitForMap(page);
    expect((await firstTile).status(), "a building tile").toBe(200);

    await moveToMapCentre(page);
    await wheelUntilZoom(page, WHEEL_STEP, (zoom) => zoom < BELOW_TILE_MINIMUM_ZOOM);
    await wheelUntilZoom(page, -WHEEL_STEP, (zoom) => zoom >= PAST_LEVEL_14_ZOOM);
    await waitUntilTileRequestsAreQuiet(() => tileRequests);

    const violations = await page.evaluate(
      () => (window as unknown as { __violations: string[] }).__violations,
    );
    const pageOrigin = new URL(page.url()).origin;
    expect
      .soft(
        workerUrls.filter((workerUrl) => isBundledMvtWorker(workerUrl, pageOrigin)),
        `a worker from the page's own origin at /assets/mvt-worker-*.js; workers seen: ${workerUrls.join(", ")}`,
      )
      .not.toEqual([]);
    expect.soft(violations, "Content-Security-Policy violations (directive and blocked URI)").toEqual([]);
    expect.soft(pageErrors, "page errors while the page zooms").toEqual([]);
    expect
      .soft(
        consoleTexts.filter((text) => /Content.Security.Policy|Failed to load worker|importScripts/i.test(text)),
        "console messages (page or worker) about a refused policy or a worker that failed to load",
      )
      .toEqual([]);
  });

  test("@live a building tile already received is not requested again after zooming in, panning and zooming out", async ({
    page,
  }) => {
    // Measured 2026-12-04: 1.2 min on an idle host. Every zoom and pan frame is rendered in software,
    // and the same steps took 8.4 min before they were shortened, on a host busy with other work, so
    // the limit leaves about four times the idle figure.
    test.setTimeout(FIRST_LOAD_TIMEOUT_MS + 240_000);
    const read = await watchBuildingTiles(page, MAP_ORIGIN);
    const quiet = () => waitUntilTileRequestsAreQuiet(settledRequestCount(read));
    await openConsoleAndWaitForMap(page);
    await moveToMapCentre(page);
    await quiet();

    await zoomIntoTileWindow(page);
    await quiet();
    await wheelUntilZoom(page, -LONG_WHEEL_STEP, (zoom) => zoom >= ZOOMED_IN_ZOOM);
    await quiet();
    // A tile created now is the moment deck.gl resizes its cache.
    await panUntilNewTile(page, read);
    await quiet();
    const completedBeforeZoomingOut = (await read()).completedCount;
    await zoomIntoTileWindow(page, LONG_WHEEL_STEP);
    await quiet();
    const { refetched } = await read();

    expect(completedBeforeZoomingOut, "tiles received before the second zoom out").toBeGreaterThan(0);
    expect(refetched, `${refetched.length} tile URLs requested again after their response`).toEqual([]);
  });
});
