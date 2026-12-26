import { expect } from "storybook/test";

import { clickPointer } from "#.storybook/pointer";
import preview from "#.storybook/preview";

import { findPanel, findPanelPlace, moveCursorTo, resetCursor } from "./cursor-story-setup";
import { PastPanelStoryDemo } from "./past-panel-story-demo";
import { useRecordingHistoryStore } from "./recording-history-store";

// Fri 11 Dec 2026, 14:32:07 in Helsinki.
const PRESENT_MS = Date.parse("2026-12-11T14:32:07+02:00");

const standBeforeHistory = (historyStartMs: number | null) => {
    useRecordingHistoryStore.setState({ history: { historyStartMs, gaps: [] } });
    moveCursorTo("2026-12-05T08:00:00+02:00", PRESENT_MS);
};

const meta = preview.meta({
    component: PastPanelStoryDemo,
    beforeEach: resetCursor,
});

export const StartKnown = meta.story({
    beforeEach: () => {
        standBeforeHistory(Date.parse("2026-12-05T14:32:07+02:00"));
    },
    play: async ({ canvas }) => {
        const heading = canvas.getByRole("heading", { name: "This is before history begins" });
        const panel = await findPanel(heading);
        await expect(panel.getByText("No data recorded")).toBeVisible();
        await expect(panel.getByText("History starts at Sat 5 Dec, 14:32:07. Nothing earlier is kept.")).toBeVisible();
        await expect(canvas.getByRole("status").textContent).toBe("This is before history begins");
        await expect(getComputedStyle(findPanelPlace(heading)).backgroundImage).toContain("repeating-linear-gradient");

        await clickPointer(panel.getByRole("button", { name: "Go to start of history" }));

        await expect(canvas.queryByRole("heading")).not.toBeInTheDocument();
        // A minute past the start, which moves on with the present (CH-21).
        await expect(canvas.getByText("Sat 5 Dec, 14:33:07")).toBeVisible();
        await expect(canvas.getByRole("slider", { name: "Time cursor, last 7 days" })).toHaveFocus();
    },
});

/** With nothing recorded there is no start to name or to go to. */
export const StartUnknown = meta.story({
    beforeEach: () => {
        standBeforeHistory(null);
    },
    play: async ({ canvas }) => {
        const heading = canvas.getByRole("heading", { name: "This is before history begins" });
        const panel = await findPanel(heading);

        await expect(panel.getByText("Nothing this early is kept.")).toBeVisible();
        await expect(panel.queryByRole("button")).not.toBeInTheDocument();
    },
});
