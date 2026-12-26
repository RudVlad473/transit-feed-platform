import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

/** What a built Storybook says it holds, one entry per story and docs page. */
type StoryIndex = { readonly entries: Record<string, { readonly type: string; readonly importPath: string }> };

/** The part of Storybook's preview object that says how far the story on the page has got. */
type PreviewWindow = { readonly __STORYBOOK_PREVIEW__?: { readonly currentRender?: { readonly phase?: string } } };

const index = JSON.parse(
    readFileSync(new URL("../storybook-static/index.json", import.meta.url), "utf8"),
) as StoryIndex;

const sharedStoryIds = Object.entries(index.entries)
    .filter(([, entry]) => entry.type === "story" && entry.importPath.startsWith("./src/shared/ui/"))
    .map(([id]) => id);

for (const id of sharedStoryIds) {
    test(`${id} looks as its committed image`, async ({ page }) => {
        // The built Storybook only logs a failed play, and leaves the page looking like a passed one.
        const errors: string[] = [];
        page.on("console", (message) => {
            if (message.type() === "error") {
                errors.push(message.text());
            }
        });
        page.on("pageerror", (error) => {
            errors.push(String(error));
        });
        await page.goto(`/iframe.html?id=${id}&viewMode=story`);
        // A play function changes what the story shows, so the image is taken after it.
        await page.waitForFunction(
            () => (globalThis as PreviewWindow).__STORYBOOK_PREVIEW__?.currentRender?.phase === "finished",
        );
        // An error page finishes too.
        await expect(page.locator("body")).toHaveClass(/\bsb-show-main\b/);
        expect(errors).toEqual([]);
        await page.evaluate(() => document.fonts.ready);

        await expect(page.locator("#storybook-root")).toHaveScreenshot(`${id}.png`);
    });
}
