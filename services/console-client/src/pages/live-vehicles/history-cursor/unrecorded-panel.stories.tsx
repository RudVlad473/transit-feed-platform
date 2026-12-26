import { expect } from "storybook/test";

import { clickPointer } from "#.storybook/pointer";
import preview from "#.storybook/preview";

import { findPanel, findPanelPlace, moveCursorTo, refuseLookup, resetCursor } from "./cursor-story-setup";
import { PastPanelStoryDemo } from "./past-panel-story-demo";
import { useRecordingHistoryStore } from "./recording-history-store";

const PRESENT_MS = Date.parse("2026-12-11T14:32:07+02:00");
const HEADING = "This moment is after the newest recording";

/** A feed silent for some hours, and the cursor at a refused moment within the silence. */
const standAfterTheRecording = () => {
    useRecordingHistoryStore.getState().receiveHistory(
        {
            historyStartMs: Date.parse("2026-12-05T14:32:07+02:00"),
            recordedUntilMs: Date.parse("2026-12-11T09:12:00+02:00"),
            gaps: [],
        },
        PRESENT_MS,
    );
    moveCursorTo("2026-12-11T11:32:00+02:00", PRESENT_MS);
    refuseLookup();
};

const meta = preview.meta({
    component: PastPanelStoryDemo,
    beforeEach: resetCursor,
});

export const Silent = meta.story({
    beforeEach: standAfterTheRecording,
    play: async ({ canvas }) => {
        const heading = canvas.getByRole("heading", { name: HEADING });
        const panel = await findPanel(heading);
        await expect(panel.getByText("No data recorded")).toBeVisible();
        await expect(
            panel.getByText(
                "Nothing has been recorded since Fri 11 Dec, 09:12:00. " +
                    "The map is empty because nothing was stored, not because no vehicles were running.",
            ),
        ).toBeVisible();
        await expect(canvas.getByRole("status").textContent).toBe(HEADING);
        await expect(getComputedStyle(findPanelPlace(heading)).backgroundImage).toContain("repeating-linear-gradient");

        await clickPointer(panel.getByRole("button", { name: "Last data, 09:12:00" }));

        await expect(canvas.queryByRole("heading")).not.toBeInTheDocument();
        await expect(canvas.getByText("Fri 11 Dec, 09:12:00")).toBeVisible();
        await expect(canvas.getByRole("slider", { name: "Time cursor, last 7 days" })).toHaveFocus();
    },
});

/** Under a minute was recorded before the silence: the newest moment to ask for lies before the history. */
export const NothingToLeadTo = meta.story({
    beforeEach: () => {
        useRecordingHistoryStore.getState().receiveHistory(
            {
                historyStartMs: Date.parse("2026-12-11T09:12:00+02:00"),
                recordedUntilMs: Date.parse("2026-12-11T09:11:40+02:00"),
                gaps: [],
            },
            PRESENT_MS,
        );
        moveCursorTo("2026-12-11T11:32:00+02:00", PRESENT_MS);
        refuseLookup();
    },
    play: async ({ canvas }) => {
        const panel = await findPanel(canvas.getByRole("heading", { name: HEADING }));

        await expect(
            panel.getByText(
                "Nothing that can be shown has been recorded. " +
                    "The map is empty for that reason, not because no vehicles were running.",
            ),
        ).toBeVisible();
        await expect(panel.queryByRole("button")).not.toBeInTheDocument();
    },
});

/** Left standing, so that the accessibility scan after it meets the panel over its hatch. */
export const Standing = meta.story({
    beforeEach: standAfterTheRecording,
    play: async ({ canvas }) => {
        const panel = await findPanel(canvas.getByRole("heading", { name: HEADING }));

        await expect(panel.getByRole("button", { name: "Last data, 09:12:00" })).toBeVisible();
    },
});
