import { writeFile } from "node:fs/promises";

import { expect, type TestInfo } from "@playwright/test";

import { type ConsolePage } from "../drivers/console-page";

// What the accessibility specs of two projects share: the map being there and the axe scan.

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export const waitForMap = (consolePage: ConsolePage) =>
    expect.poll(() => consolePage.readLayerIds(), { message: "the map" }).not.toBeNull();

export const expectNoViolations = async (consolePage: ConsolePage, testInfo: TestInfo, name: string): Promise<void> => {
    const results = await consolePage.scanAccessibility(WCAG_TAGS);
    // A file and not a body: the list reporter keeps no body of a passing test, and `incomplete` is read by hand.
    const path = testInfo.outputPath(`${name}.json`);
    await writeFile(path, JSON.stringify(results, null, 2));
    await testInfo.attach(name, { path, contentType: "application/json" });
    expect(results.violations).toEqual([]);
};
