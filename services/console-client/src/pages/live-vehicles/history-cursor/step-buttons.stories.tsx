import { expect, userEvent } from "storybook/test";

import preview from "#.storybook/preview";

import { useCursorStore } from "./cursor-store";
import { StepButtons } from "./step-buttons";

const FORWARD = ["Forward 10 seconds", "Forward 1 minute", "Forward 1 hour"];
const BACK = ["Back 1 hour", "Back 1 minute", "Back 10 seconds"];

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
        await userEvent.click(canvas.getByRole("button", { name: "Back 1 hour" }));

        for (const name of [...BACK, ...FORWARD]) {
            await expect(canvas.getByRole("button", { name })).toBeEnabled();
        }
        await expect(canvas.getByRole("button", { name: "Back to live" })).toBeVisible();
    },
});
