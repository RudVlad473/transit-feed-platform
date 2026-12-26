import { expect } from "storybook/test";

import { clickPointer } from "#.storybook/pointer";
import preview from "#.storybook/preview";

import { findPanel, findPanelPlace, moveCursorTo, resetCursor } from "./cursor-story-setup";
import { PastPanelStoryDemo } from "./past-panel-story-demo";
import { useRecordingHistoryStore } from "./recording-history-store";

const PRESENT_MS = Date.parse("2026-12-11T14:32:07+02:00");
const HISTORY_START_MS = Date.parse("2026-12-05T14:32:07+02:00");

/** A history with the one gap, and the cursor at a moment inside it. */
const standInGap = (start: string, end: string, moment: string) => {
    const gaps = [{ startMs: Date.parse(start), endMs: Date.parse(end) }];
    const history = { historyStartMs: HISTORY_START_MS, recordedUntilMs: null, gaps };
    useRecordingHistoryStore.getState().receiveHistory(history, PRESENT_MS);
    moveCursorTo(moment, PRESENT_MS);
};

const meta = preview.meta({
    component: PastPanelStoryDemo,
    beforeEach: resetCursor,
});

/** Both buttons whole inside the window, and the phone's as high as a finger needs. */
const expectUsableButtons = async (buttons: HTMLElement[]) => {
    for (const button of buttons) {
        const box = button.getBoundingClientRect();
        await expect(box.left).toBeGreaterThanOrEqual(0);
        await expect(box.right).toBeLessThanOrEqual(window.innerWidth);
        await expect(box.height).toBe(window.innerWidth >= 1152 ? 36 : 44);
        // On one line: a label too long for its half breaks into two.
        await expect(button.scrollHeight).toBeLessThanOrEqual(button.clientHeight);
    }
};

/** A gap of one night, and the way back to its last data. */
export const OneDay = meta.story({
    beforeEach: () => {
        standInGap("2026-12-09T00:10:00Z", "2026-12-09T02:40:00Z", "2026-12-09T01:12:00Z");
    },
    play: async ({ canvas }) => {
        const heading = canvas.getByRole("heading", { name: "This moment falls in a gap in the recording" });
        const panel = await findPanel(heading);
        const resumes = window.innerWidth >= 1152 ? "Data resumes, 04:40:00" : "Resumes, 04:40:00";
        const lastData = panel.getByRole("button", { name: "Last data, 02:10:00" });
        await expect(panel.getByText("No data recorded")).toBeVisible();
        await expect(
            panel.getByText(
                "Nothing was stored from Wed 9 Dec, 02:10 to 04:40. " +
                    "The map is empty because of the gap, not because no vehicles were running.",
            ),
        ).toBeVisible();
        await expect(canvas.getByRole("status").textContent).toBe("This moment falls in a gap in the recording");
        await expect(getComputedStyle(findPanelPlace(heading)).backgroundImage).toContain("repeating-linear-gradient");
        await expectUsableButtons([lastData, panel.getByRole("button", { name: resumes })]);

        await clickPointer(lastData);

        await expect(canvas.queryByRole("heading")).not.toBeInTheDocument();
        await expect(canvas.getByText("Wed 9 Dec, 02:10:00")).toBeVisible();
        await expect(canvas.getByRole("status")).toHaveTextContent("Loading Wed 9 Dec, 02:10:00");
        // The pressed button is gone with its panel.
        await expect(canvas.getByRole("slider", { name: "Time cursor, last 7 days" })).toHaveFocus();
    },
});

/** Left standing, so that the accessibility scan after it meets the panel over its hatch. */
export const Standing = meta.story({
    beforeEach: () => {
        standInGap("2026-12-09T00:10:00Z", "2026-12-09T02:40:00Z", "2026-12-09T01:12:00Z");
    },
    play: async ({ canvas }) => {
        const panel = await findPanel(canvas.getByRole("heading"));

        await expect(panel.getByRole("button", { name: "Last data, 02:10:00" })).toBeVisible();
    },
});

/** A gap over a midnight names both days, and leads on to where data resumes. */
export const OverMidnight = meta.story({
    beforeEach: () => {
        standInGap("2026-12-08T21:00:00Z", "2026-12-08T23:00:00Z", "2026-12-08T22:00:00Z");
    },
    play: async ({ canvas }) => {
        const panel = await findPanel(canvas.getByRole("heading"));
        const resumes = window.innerWidth >= 1152 ? "Data resumes, 01:00:00" : "Resumes, 01:00:00";
        await expect(panel.getByText(/^Nothing was stored from Tue 8 Dec, 23:00 to Wed 9 Dec, 01:00\./)).toBeVisible();

        await clickPointer(panel.getByRole("button", { name: resumes }));

        await expect(canvas.queryByRole("heading")).not.toBeInTheDocument();
        await expect(canvas.getByText("Wed 9 Dec, 01:00:00")).toBeVisible();
        await expect(canvas.getByRole("slider", { name: "Time cursor, last 7 days" })).toHaveFocus();
    },
});
