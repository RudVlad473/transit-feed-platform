import { expect, test } from "../../fixtures";

// The readout's numbers are never asserted: docs/engineering-practices/PERFORMANCE.md, "The `?debug=1` readout".

// One 5 s window, plus the time the map takes to start its frame loop.
const WINDOW_TIMEOUT_MS = 20_000;

// Longer than one 5 s frame window, so a readout that was on would have printed its line.
const NO_FLAG_OBSERVATION_MS = 8000;

// Written here and not read from the page's source, so the test states the documented shape itself.
const FRAME_LINE = /^frame p95 (?:\d+\.\d ms|n\/a) \| frame max (?:\d+\.\d ms|n\/a) \| draw median (?:\d+ ms|n\/a)$/;

test.describe("debug readout on nonprod", () => {
    test("?debug=1 prints one frame line per window to the console and shows it on the map", async ({
        consolePage,
    }) => {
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

    test("the page prints no frame line without the flag", async ({ consolePage }) => {
        const texts = consolePage.collectConsoleTexts();

        expect(await consolePage.open("/")).toBe(200);
        await consolePage.observeFor(NO_FLAG_OBSERVATION_MS);

        expect(
            texts.filter((text) => text.startsWith("frame p95")),
            "frame lines printed without ?debug=1",
        ).toEqual([]);
        await expect(consolePage.frameReadout).toHaveCount(0);
    });
});
