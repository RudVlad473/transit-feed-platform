import { type Page } from "@playwright/test";

import { expect, test } from "../../drivers/map-origin";

/*
 * Needs the nonprod cluster, which reads only the test broker. The readout's numbers are never asserted:
 * docs/engineering-practices/PERFORMANCE.md, "The `?debug=1` readout".
 */

const STREAM_PATH = "/api/v1/vehicle-positions/stream";
const FIRST_LOAD_TIMEOUT_MS = 60_000;
// One 5 s window, plus the time the map takes to start its frame loop.
const WINDOW_TIMEOUT_MS = 20_000;

// Written here and not read from the page's source, so the test states the documented shape itself.
const FRAME_LINE = /^frame p95 (?:\d+\.\d ms|n\/a) \| frame max (?:\d+\.\d ms|n\/a) \| draw median (?:\d+ ms|n\/a)$/;

// A loaded console is one whose stream request was answered; the readout needs only the page's frame loop.
const openConsole = async (page: Page, path: string): Promise<void> => {
    const stream = page.waitForResponse((response) => new URL(response.url()).pathname === STREAM_PATH, {
        timeout: FIRST_LOAD_TIMEOUT_MS,
    });
    await page.goto(path);
    expect((await stream).status()).toBe(200);
};

const collectConsoleTexts = (page: Page): string[] => {
    const texts: string[] = [];
    page.on("console", (message) => texts.push(message.text()));
    return texts;
};

test.describe("debug readout on nonprod", () => {
    test("?debug=1 prints one frame line per window to the console and shows it on the map", async ({ page }) => {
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
});
