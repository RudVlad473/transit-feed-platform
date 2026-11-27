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
    const attribution = page.locator(".map-region .maplibregl-ctrl-attrib");
    await expect(attribution).toBeVisible({ timeout: 30_000 });
    // toHaveText normalises whitespace, so the three links and their spaces compare as one line.
    await expect(attribution).toHaveText(ATTRIBUTION);
    // The expanded text, not the compact "i" button that hides it.
    await expect(attribution).not.toHaveClass(/maplibregl-compact/);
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
});
