import { expect, waitFor } from "storybook/test";

import { clickPointer } from "#.storybook/pointer";
import preview from "#.storybook/preview";

import {
    answerWithPicture,
    findPanel,
    findPanelPlace,
    moveCursorTo,
    refuseLookup,
    resetCursor,
} from "./cursor-story-setup";
import { PastPanelStoryDemo } from "./past-panel-story-demo";

// Fri 11 Dec 2026, 14:32:07 in Helsinki.
const PRESENT_MS = Date.parse("2026-12-11T14:32:07+02:00");
const MOMENT = "2026-12-11T14:31:00+02:00";
const HEADING = "The history is not answering yet";

const meta = preview.meta({
    component: PastPanelStoryDemo,
    beforeEach: resetCursor,
});

export const Refused = meta.story({
    beforeEach: () => {
        moveCursorTo(MOMENT, PRESENT_MS);
        refuseLookup();
    },
    play: async ({ canvas }) => {
        const heading = canvas.getByRole("heading", { name: HEADING });
        const panel = await findPanel(heading);
        await expect(panel.getByText("No answer yet")).toBeVisible();
        await expect(
            panel.getByText(
                "The latest minutes can take a while to arrive, and after a restart of the server several minutes. " +
                    "The page keeps trying.",
            ),
        ).toBeVisible();
        await expect(canvas.getByRole("status").textContent).toBe(HEADING);
        // Nothing is over the veil and the frame under it but the panel.
        await expect(getComputedStyle(findPanelPlace(heading)).backgroundImage).toBe("none");

        await clickPointer(panel.getByRole("button", { name: "Back to live" }));

        await expect(canvas.queryByRole("heading")).not.toBeInTheDocument();
        await expect(canvas.getByRole("button", { name: "Live" })).toBeDisabled();
        await expect(canvas.getByRole("slider", { name: "Time cursor, last 7 days" })).toHaveFocus();
    },
});

/** Left standing, so that the accessibility scan after it meets the panel. */
export const Standing = meta.story({
    beforeEach: () => {
        moveCursorTo(MOMENT, PRESENT_MS);
        refuseLookup();
    },
    play: async ({ canvas }) => {
        const panel = await findPanel(canvas.getByRole("heading", { name: HEADING }));

        await expect(panel.getByRole("button", { name: "Back to live" })).toBeVisible();
    },
});

/** The panel goes by itself when the picture comes, and the page says so once. */
export const Answered = meta.story({
    beforeEach: () => {
        moveCursorTo(MOMENT, PRESENT_MS);
        refuseLookup();
    },
    play: async ({ canvas }) => {
        await expect(canvas.getByRole("heading", { name: HEADING })).toBeInTheDocument();

        answerWithPicture(MOMENT);

        await waitFor(() => expect(canvas.queryByRole("heading")).not.toBeInTheDocument());
        await expect(canvas.getByRole("status")).toHaveTextContent("Showing Fri 11 Dec, 14:31:00");
    },
});

export const NoPanelBeforeTheFirstRefusal = meta.story({
    beforeEach: () => {
        moveCursorTo(MOMENT, PRESENT_MS);
    },
    play: async ({ canvas }) => {
        await expect(canvas.queryByRole("heading")).not.toBeInTheDocument();
    },
});

/** A picture with no Vehicles outside a gap is an empty street, and nothing is said over it. */
export const NoPanelOverAPicture = meta.story({
    beforeEach: () => {
        moveCursorTo(MOMENT, PRESENT_MS);
        answerWithPicture(MOMENT);
    },
    play: async ({ canvas }) => {
        await expect(canvas.queryByRole("heading")).not.toBeInTheDocument();
    },
});

export const NoPanelWhileLive = meta.story({
    play: async ({ canvas }) => {
        await expect(canvas.queryByRole("heading")).not.toBeInTheDocument();
    },
});
