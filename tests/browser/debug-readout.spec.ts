import { expect, type Page, test } from "@playwright/test";

// Every test is tagged @live: it needs the one-command cluster (scripts/cluster/up_cluster.fish)
// and the live HSL feed, so the default gate (no live network, VER-06) does not run this suite.
// The numbers of the readout are a measurement for the person reading them, never a pass criterion:
// a frame time depends on the GPU, the host load and the tab, so this spec checks that the line
// appears with ?debug=1 and has the documented shape (n/a is accepted), and that it does not appear without.

const STREAM_PATH = "/api/v1/vehicle-positions/stream";
const FIRST_LOAD_TIMEOUT_MS = 60_000;
// One 5 s window, plus the time the map takes to start its frame loop.
const WINDOW_TIMEOUT_MS = 20_000;
const NO_FLAG_OBSERVATION_MS = 8_000;

// The documented line: three figures, each a number with its unit or n/a. The pattern is written here,
// not read from the page's source.
const FRAME_LINE = /^frame p95 (?:\d+\.\d ms|n\/a) \| frame max (?:\d+\.\d ms|n\/a) \| draw median (?:\d+ ms|n\/a)$/;

// A loaded console is one whose stream request was answered; the readout needs only the page's frame loop.
async function openConsole(page: Page, path: string): Promise<void> {
  const stream = page.waitForResponse((response) => new URL(response.url()).pathname === STREAM_PATH, {
    timeout: FIRST_LOAD_TIMEOUT_MS,
  });
  await page.goto(path);
  expect((await stream).status()).toBe(200);
}

function collectConsoleTexts(page: Page): string[] {
  const texts: string[] = [];
  page.on("console", (message) => texts.push(message.text()));
  return texts;
}

test.describe("debug readout against the local cluster", () => {
  test("@live ?debug=1 prints one frame line per window to the console and shows it on the map", async ({
    page,
  }) => {
    test.setTimeout(FIRST_LOAD_TIMEOUT_MS + WINDOW_TIMEOUT_MS + 30_000);
    const texts = collectConsoleTexts(page);

    await openConsole(page, "/?debug=1");

    await expect
      .poll(() => texts.find((text) => text.startsWith("frame p95")), {
        message: "the first frame line of ?debug=1",
        timeout: WINDOW_TIMEOUT_MS,
      })
      .toBeDefined();
    expect(texts.find((text) => text.startsWith("frame p95"))).toMatch(FRAME_LINE);
    await expect(page.getByText(/^frame p95 /).first()).toBeVisible();
  });

  test("@live the page prints no frame line without the flag", async ({ page }) => {
    test.setTimeout(FIRST_LOAD_TIMEOUT_MS + NO_FLAG_OBSERVATION_MS + 30_000);
    const texts = collectConsoleTexts(page);

    await openConsole(page, "/");
    // eslint-disable-next-line playwright/no-wait-for-timeout -- a fixed observation window, longer than one 5 s frame window: the absence of a line has no event to wait for
    await page.waitForTimeout(NO_FLAG_OBSERVATION_MS);

    expect(
      texts.filter((text) => text.startsWith("frame p95")),
      "frame lines printed without ?debug=1",
    ).toEqual([]);
  });
});
