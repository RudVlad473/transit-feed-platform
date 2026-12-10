import { FIRST_LOAD_TIMEOUT_MS } from "../../drivers/console-page";
import { expect, test } from "../../fixtures";

/*
 * Needs the nonprod cluster, which reads only the test broker. The readout's numbers are never asserted:
 * docs/engineering-practices/PERFORMANCE.md, "The `?debug=1` readout".
 */

// One 5 s window, plus the time the map takes to start its frame loop.
const WINDOW_TIMEOUT_MS = 20_000;

// Written here and not read from the page's source, so the test states the documented shape itself.
const FRAME_LINE = /^frame p95 (?:\d+\.\d ms|n\/a) \| frame max (?:\d+\.\d ms|n\/a) \| draw median (?:\d+ ms|n\/a)$/;

test.describe("debug readout on nonprod", () => {
    test("?debug=1 prints one frame line per window to the console and shows it on the map", async ({
        consolePage,
    }) => {
        test.setTimeout(FIRST_LOAD_TIMEOUT_MS + WINDOW_TIMEOUT_MS + 30_000);
        const texts = consolePage.collectConsoleTexts();

        // A loaded console is one whose stream request was answered; the readout needs only the page's frame loop.
        expect(await consolePage.open("/?debug=1")).toBe(200);

        await expect
            .poll(() => texts.find((text) => text.startsWith("frame p95")), {
                message: "the first frame line of ?debug=1",
                timeout: WINDOW_TIMEOUT_MS,
            })
            .toBeDefined();
        expect(texts.find((text) => text.startsWith("frame p95"))).toMatch(FRAME_LINE);
        await expect(consolePage.frameReadout).toBeVisible();
    });
});
