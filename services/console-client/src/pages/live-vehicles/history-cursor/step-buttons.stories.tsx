import { expect, userEvent } from "storybook/test";

import preview from "#.storybook/preview";

import { useCursorStore } from "./cursor-store";
import { StepButtons } from "./step-buttons";

// Each name is the design's words followed by what the button shows.
const BACK = ["Back 1 hour, −1 h", "Back 1 minute, −1 min", "Back 10 seconds, −10 s"];
const FORWARD = ["Forward 10 seconds, +10 s", "Forward 1 minute, +1 min", "Forward 1 hour, +1 h"];

const meta = preview.meta({
    component: StepButtons,
    // The cursor outlives a story, so each one starts from live.
    beforeEach: () => {
        useCursorStore.getState().returnToLive();
    },
});

export const Live = meta.story({
    play: async ({ canvas }) => {
        for (const name of FORWARD) {
            await expect(canvas.getByRole("button", { name })).toBeDisabled();
        }
        await expect(canvas.queryByRole("button", { name: "Back to live" })).not.toBeInTheDocument();
    },
});

export const Past = meta.story({
    play: async ({ canvas }) => {
        await userEvent.click(canvas.getByRole("button", { name: "Back 1 hour, −1 h" }));

        for (const name of [...BACK, ...FORWARD]) {
            await expect(canvas.getByRole("button", { name })).toBeEnabled();
        }
        await expect(canvas.getByRole("button", { name: "Back to live" })).toBeVisible();
    },
});
