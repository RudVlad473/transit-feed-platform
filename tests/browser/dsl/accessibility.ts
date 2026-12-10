import { writeFile } from "node:fs/promises";

import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type TestInfo } from "@playwright/test";

import { readLayerIds } from "../drivers/map-trails";

// What the accessibility specs of two projects share: the Staleness banner, the map being there and the axe scan.

export const STALE_TEXT = "Data is stale: the map shows the last positions";
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// The trail slider's <output> has the status role too; its text is the trail's seconds.
export const locateBanner = (page: Page) => page.getByRole("status").filter({ hasNotText: /^\d+ s$/ });

export const waitForMap = (page: Page) => expect.poll(() => readLayerIds(page), { message: "the map" }).not.toBeNull();

export const expectNoViolations = async (page: Page, testInfo: TestInfo, name: string): Promise<void> => {
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    // A file and not a body: the list reporter keeps no body of a passing test, and `incomplete` is read by hand.
    const path = testInfo.outputPath(`${name}.json`);
    await writeFile(path, JSON.stringify(results, null, 2));
    await testInfo.attach(name, { path, contentType: "application/json" });
    expect(results.violations).toEqual([]);
};
