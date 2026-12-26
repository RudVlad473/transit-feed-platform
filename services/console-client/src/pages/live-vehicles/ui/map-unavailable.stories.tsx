import { expect } from "storybook/test";

import preview from "#.storybook/preview";

import { MapUnavailable } from "./map-unavailable";

const meta = preview.meta({
    component: MapUnavailable,
});

export const Stated = meta.story({
    play: async ({ canvas }) => {
        await expect(canvas.getByRole("heading", { level: 2, name: "Map unavailable" })).toBeVisible();

        const text = canvas.getByText(/^The map needs WebGL 2/);
        const place = window.innerWidth >= 1152 ? "at the top left" : "line above";

        // What the reader sees: the other arrangement's words are hidden.
        await expect(text.innerText).toBe(
            `The map needs WebGL 2, which this browser does not offer or has turned off. The status ${place} still reports the data.`,
        );
        await expect(canvas.queryByRole("button")).toBeNull();
    },
});
