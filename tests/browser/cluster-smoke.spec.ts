import { type APIRequestContext, expect, type Page, test } from "@playwright/test";

// Every test is tagged @live: it needs the one-command cluster (scripts/cluster/up_cluster.fish)
// and the live HSL feed, so the default gate (no live network, VER-06) does not run this suite.
// Expected values come from ADR 0011 (attribution), ADR 0010 and the contracts, never from a run.

const ATTRIBUTION = "OpenFreeMap © OpenMapTiles Data from OpenStreetMap";
const TABLE_ROW = '#vehicle-table tbody tr:has(th[scope="row"])';
const FIRST_ROW_TIMEOUT_MS = 60_000;
const OBSERVATION_MS = 30_000;
const SAMPLE_ROWS = 20;

async function openConsoleAndWaitForRows(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator(TABLE_ROW).first()).toBeVisible({ timeout: FIRST_ROW_TIMEOUT_MS });
}

// The map origin comes from the configuration the cluster serves, never from a literal here.
async function mapOrigin(request: APIRequestContext): Promise<string> {
  const response = await request.get("/config.json");
  expect(response.ok()).toBe(true);
  const config: unknown = await response.json();
  expect(config).toHaveProperty("map_style_url");
  return new URL((config as { map_style_url: string }).map_style_url).origin;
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

// Vehicle key (first column) to "latitude,longitude" for the first rows of the table.
async function samplePositions(page: Page): Promise<Map<string, string>> {
  const rows = await page.locator(TABLE_ROW).evaluateAll(
    (elements, limit) =>
      elements.slice(0, limit).map((row) => {
        const key = row.querySelector("th")?.textContent ?? "";
        const cells = Array.from(row.querySelectorAll("td")).map((cell) => cell.textContent ?? "");
        // Columns after the row header: Mode, Route, Latitude, Longitude, Delay, Event time.
        return [key, `${cells[2] ?? ""},${cells[3] ?? ""}`] as const;
      }),
    SAMPLE_ROWS,
  );
  return new Map(rows);
}

test.describe("console against the local cluster", () => {
  test("@live attribution is visible in full", async ({ page }) => {
    await page.goto("/");
    const attribution = page.locator(".map-region .map-attribution");
    await expect(attribution).toBeVisible({ timeout: 30_000 });
    // toHaveText normalises whitespace, so the three links and their spaces compare as one line.
    // The full text is shown as text, not behind a button.
    await expect(attribution).toHaveText(ATTRIBUTION);
  });

  test("@live the map canvas and the vehicle table appear", async ({ page, request }, testInfo) => {
    test.setTimeout(FIRST_ROW_TIMEOUT_MS + 60_000);
    const origin = await mapOrigin(request);
    // A blank basemap with a working canvas is what a blocked tile worker looks like, so the
    // check is that a vector tile (<z>/<x>/<y>.pbf, not a font glyph file) arrives from the map origin.
    const tile = page.waitForResponse(
      (response) =>
        response.url().startsWith(`${origin}/`) && /\/\d+\/\d+\/\d+\.pbf(\?|$)/.test(response.url()),
      { timeout: 30_000 },
    );
    await page.goto("/");
    expect((await tile).status()).toBe(200);
    await expect(page.locator(".map-region canvas").first()).toBeAttached({ timeout: 30_000 });
    await expect(page.locator(TABLE_ROW).first()).toBeVisible({ timeout: FIRST_ROW_TIMEOUT_MS });
    // The viewport, not the full page: the table lists every vehicle and is thousands of pixels tall.
    await page.screenshot({ path: testInfo.outputPath("map-and-table.png") });
  });

  test("@live vehicles move", async ({ page }, testInfo) => {
    test.setTimeout(FIRST_ROW_TIMEOUT_MS + OBSERVATION_MS + 30_000);
    await openConsoleAndWaitForRows(page);
    const before = await samplePositions(page);
    expect(before.size).toBeGreaterThan(0);

    await page.waitForTimeout(OBSERVATION_MS);
    const after = await samplePositions(page);
    await page.screenshot({ path: testInfo.outputPath("map-after-30s.png") });

    // Only vehicles still listed in both samples can be compared; a vehicle that left is not a move.
    const moved = [...before].filter(([key, position]) => {
      const later = after.get(key);
      return later !== undefined && later !== position;
    });
    expect(
      moved.length,
      `none of ${before.size} sampled vehicles changed position in ${OBSERVATION_MS} ms`,
    ).toBeGreaterThan(0);
  });

  test("@live the page contacts only console-server and the map origin", async ({
    page,
    request,
  }) => {
    test.setTimeout(FIRST_ROW_TIMEOUT_MS + OBSERVATION_MS + 30_000);
    const requested: string[] = [];
    page.on("request", (pageRequest) => requested.push(pageRequest.url()));

    await openConsoleAndWaitForRows(page);
    await page.waitForTimeout(OBSERVATION_MS);

    const allowedOrigins = new Set([new URL(page.url()).origin, await mapOrigin(request)]);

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

  test("@live the first Tab reaches the skip link", async ({ page }) => {
    await page.goto("/");
    const skipLink = page.locator("a.skip-link");
    await expect(skipLink).toBeAttached();
    await page.keyboard.press("Tab");
    await expect(skipLink).toBeFocused();
    // toBeVisible alone passes for an element parked off-screen, so the link must be on screen.
    await expect(skipLink).toBeVisible();
    await expect(skipLink).toBeInViewport({ ratio: 1 });
  });

  test("@live the map opens at the trips example's view", async ({ page }) => {
    test.setTimeout(FIRST_ROW_TIMEOUT_MS + 30_000);
    await openConsoleAndWaitForRows(page);

    const view = await readMapView(page);

    expect(view, "the map instance is reachable through the React fiber tree").not.toBeNull();
    // SERVE-10: the pitch and zoom of deck.gl's trips example (its source sets pitch 45, zoom 13).
    expect.soft(view?.pitch, "pitch of the first view").toBe(45);
    expect.soft(view?.zoom, "zoom of the first view").toBe(13);
  });

  test("@live the map zooms in under the pointer", async ({ page }, testInfo) => {
    test.setTimeout(FIRST_ROW_TIMEOUT_MS + 60_000);
    await openConsoleAndWaitForRows(page);
    const first = await readMapView(page);
    expect(first, "the map instance is reachable through the React fiber tree").not.toBeNull();
    const region = await page.locator(".map-region").boundingBox();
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

  test("@live deck.gl draws the buildings from the tile origin", async ({ page, request }) => {
    test.setTimeout(FIRST_ROW_TIMEOUT_MS + 30_000);
    const origin = await mapOrigin(request);
    // The dark style names backup_planet, so these two requests (the TileJSON and a tile under
    // /planet/) are deck.gl's MVTLayer's and not MapLibre's. The test cannot tell them apart if
    // OpenFreeMap renames either path.
    const tileJson = page.waitForResponse((response) => response.url() === `${origin}/planet`, {
      timeout: 30_000,
    });
    const tile = page.waitForResponse(
      (response) =>
        response.url().startsWith(`${origin}/planet/`) && /\.pbf(\?|$)/.test(response.url()),
      { timeout: 30_000 },
    );
    await page.goto("/");
    expect((await tileJson).status(), "the buildings' TileJSON").toBe(200);
    expect((await tile).status(), "a building tile").toBe(200);
  });

  test("@live the attribution links are not covered by the map canvas", async ({ page }) => {
    await page.goto("/");
    const link = page.locator(".map-region .map-attribution a").first();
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
    test.setTimeout(FIRST_ROW_TIMEOUT_MS + 30_000);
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
    await openConsoleAndWaitForRows(page);

    const sources = await page.evaluate(
      () => (window as unknown as { __shaderSources: string[] }).__shaderSources,
    );

    // The uniform block TripsLayer's shaders read (@deck.gl/geo-layers 9.4.2). It proves the layer
    // exists in the shipped bundle and initialises, not that a trail is visible or fades.
    expect(sources.some((source) => source.includes("trips.currentTime"))).toBe(true);
    // The example draws no head marker: the dot layer's uniform block (scatterplot.*) is in no shader.
    expect(
      sources.some((source) => source.includes("scatterplot.")),
      "a shader of the dot layer was compiled, so the page draws a head marker",
    ).toBe(false);
  });

  test("@live the trails run without a console error, page error or policy violation", async ({
    page,
  }, testInfo) => {
    test.setTimeout(FIRST_ROW_TIMEOUT_MS + 60_000);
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
    await openConsoleAndWaitForRows(page);

    // Trails exist after a few reports per vehicle; the layer draws and animates meanwhile.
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
});
