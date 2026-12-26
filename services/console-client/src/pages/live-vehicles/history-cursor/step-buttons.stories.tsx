import { useRef } from "react";
import { expect, within } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import preview from "#.storybook/preview";

import { useCursorStore } from "./cursor-store";
import { useRecordingHistoryStore } from "./recording-history-store";
import { StepButtons } from "./step-buttons";
import { TimeReadout } from "./time-readout";

// Fri 11 Dec 2026, 14:32:07 in Helsinki.
const PRESENT_MS = Date.parse("2026-12-11T14:32:07+02:00");

const readPresentMs = () => PRESENT_MS;

// Each name is the design's words followed by what the button shows.
const BACK = ["Back 1 hour, −1 h", "Back 1 minute, −1 min", "Back 10 seconds, −10 s"];
const FORWARD = ["Forward 10 seconds, +10 s", "Forward 1 minute, +1 min", "Forward 1 hour, +1 h"];

/** The steps beside the readout they move, with a stand-in for the track the focus is handed to. */
const StepButtonsDemo = () => {
    const trackRef = useRef<HTMLButtonElement>(null);

    return (
        <div className="flex flex-col items-start gap-3">
            <button ref={trackRef} type="button">
                Time track
            </button>

            <StepButtons
                readNowMs={readPresentMs}
                onLiveReached={() => {
                    trackRef.current?.focus();
                }}
            />

            <TimeReadout readNowMs={readPresentMs} draggedTarget={null} />
        </div>
    );
};

const meta = preview.meta({
    component: StepButtonsDemo,
    // The cursor and the history outlive a story, so each one starts from live with none read.
    beforeEach: () => {
        useCursorStore.getState().returnToLive();
        useRecordingHistoryStore.setState({ history: null });
    },
});

export const Live = meta.story({
    play: async ({ canvas }) => {
        const group = within(canvas.getByRole("group", { name: "Step time" }));

        await expect(group.getAllByRole("button")).toHaveLength(6);
        for (const name of BACK) {
            await expect(group.getByRole("button", { name })).toBeEnabled();
        }
        for (const name of FORWARD) {
            await expect(group.getByRole("button", { name })).toBeDisabled();
        }
        for (const button of group.getAllByRole("button")) {
            await expect(button.getBoundingClientRect().height).toBe(window.innerWidth >= 1152 ? 34 : 42);
        }
    },
});

export const Past = meta.story({
    play: async ({ canvas }) => {
        // To the hour's step back.
        await pressKeys("{Tab}{Tab}{Enter}");
        await expect(canvas.getByText("Fri 11 Dec, 13:32:07")).toBeVisible();
        for (const name of [...BACK, ...FORWARD]) {
            await expect(canvas.getByRole("button", { name })).toBeEnabled();
        }

        // On to the hour's step forward, which reaches the present and is then disabled.
        await pressKeys("{Tab}{Tab}{Tab}{Tab}{Tab}{Enter}");
        await expect(canvas.getByText("Fri 11 Dec, 14:32:07")).toBeVisible();
        await expect(canvas.getByRole("button", { name: "Forward 1 hour, +1 h" })).toBeDisabled();
        await expect(canvas.getByRole("button", { name: "Time track" })).toHaveFocus();
    },
});
