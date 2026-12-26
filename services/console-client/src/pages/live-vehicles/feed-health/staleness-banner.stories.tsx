import { expect } from "storybook/test";

import preview from "#.storybook/preview";

import { StalenessBanner } from "./staleness-banner";

const meta = preview.meta({
    component: StalenessBanner,
});

export const Up = meta.story({
    args: { isUp: true },
    play: async ({ canvas }) => {
        const banner = canvas.getByRole("alert");
        const text = canvas.getByText("Data is stale: the map shows the last positions");

        await expect(banner).toHaveTextContent(/^Data is stale: the map shows the last positions$/);
        await expect(getComputedStyle(text).backgroundColor).toBe("rgb(245, 184, 61)");
        await expect(getComputedStyle(text).color).toBe("rgb(31, 21, 0)");
        const box = text.getBoundingClientRect();
        // The desktop's 400 by 36; on the phone the whole line, which the story's own padding makes 358.
        if (window.innerWidth >= 1152) {
            await expect([box.width, box.height]).toEqual([400, 36]);
        } else {
            await expect(box.width).toBe(358);
        }
    },
});

/** The element stays, so that what comes into it is announced. */
export const Down = meta.story({
    args: { isUp: false },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole("alert")).toBeEmptyDOMElement();
    },
});
