import { useState } from "react";
import { expect, screen, waitFor } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import { clickPointer } from "#.storybook/pointer";
import preview from "#.storybook/preview";

import { useCursorStore } from "./cursor-store";
import { answerWithPicture } from "./cursor-story-setup";
import { GoToForm } from "./go-to-form";
import { useRecordingHistoryStore } from "./recording-history-store";
import { TimeReadout } from "./time-readout";

const PRESENT_MS = Date.parse("2026-12-11T14:32:07+02:00");

const readPresentMs = () => PRESENT_MS;

/** The form beside the readout it moves, with a count of the times it said it was done. */
const GoToDemo = () => {
    const [doneCount, setDoneCount] = useState(0);

    return (
        <div className="flex flex-col items-start gap-3">
            <GoToForm
                readNowMs={readPresentMs}
                onDone={() => {
                    setDoneCount((count) => count + 1);
                }}
            />

            <TimeReadout readNowMs={readPresentMs} draggedTarget={null} />

            <p>{`Done ${String(doneCount)}`}</p>
        </div>
    );
};

const moveTo = (moment: string) => {
    useCursorStore.getState().move({ kind: "to", atMs: Date.parse(moment) }, PRESENT_MS);
};

const meta = preview.meta({
    component: GoToDemo,
    // The cursor and the history outlive a story, so each one starts from live with none read.
    beforeEach: () => {
        useCursorStore.getState().returnToLive();
        useRecordingHistoryStore.setState({ history: null });
    },
});

export const Live = meta.story({
    play: async ({ canvas }) => {
        await expect(canvas.getByRole("combobox", { name: "Day" })).toHaveTextContent("Today");
        await expect(canvas.getByLabelText("Time, Helsinki")).toHaveValue("14:32:07");
    },
});

export const Follows = meta.story({
    beforeEach: () => {
        moveTo("2026-12-10T08:15:00+02:00");
    },
    play: async ({ canvas }) => {
        const day = canvas.getByRole("combobox", { name: "Day" });
        const time = canvas.getByLabelText("Time, Helsinki");
        await expect(day).toHaveTextContent("Yesterday");
        await expect(time).toHaveValue("08:15:00");

        moveTo("2026-12-09T08:14:00+02:00");
        await waitFor(() => expect(time).toHaveValue("08:14:00"));
        await expect(day).toHaveTextContent("Wed 9 Dec");

        // To the field's hours, then typed over: an edit stays.
        await pressKeys("{Tab}{Tab}");
        await pressKeys("070000");
        await expect(time).toHaveValue("07:00:00");

        // The cursor moved by another control starts the form over.
        moveTo("2026-12-09T08:13:00+02:00");
        await waitFor(() => expect(time).toHaveValue("08:13:00"));
    },
});

export const Submitted = meta.story({
    beforeEach: () => {
        moveTo("2026-12-09T10:00:00+02:00");
    },
    play: async ({ canvas }) => {
        await pressKeys("{Tab}{Enter}");
        await waitFor(() => expect(screen.getByRole("option", { name: "Wed 9 Dec" })).toHaveFocus());
        await pressKeys("{ArrowUp}");
        await waitFor(() => expect(screen.getByRole("option", { name: "Yesterday" })).toHaveFocus());
        await pressKeys("{Enter}");
        await waitFor(() => expect(canvas.getByRole("combobox", { name: "Day" })).toHaveFocus());

        // A day chosen is not yet gone to.
        await expect(canvas.getByRole("combobox", { name: "Day" })).toHaveTextContent("Yesterday");
        await expect(canvas.getByText("Wed 9 Dec, 10:00:00")).toBeVisible();

        await pressKeys("{Tab}");
        await pressKeys("081500");
        await pressKeys("{Enter}");

        await expect(canvas.getByText("Thu 10 Dec, 08:15:00")).toBeVisible();
        await expect(canvas.getByText("Done 1")).toBeVisible();
    },
});

/** A correction made while the typed time is asked for stays when the answer comes. */
export const CorrectedWhileAsked = meta.story({
    beforeEach: () => {
        moveTo("2026-12-09T10:00:00+02:00");
    },
    play: async ({ canvas }) => {
        const time = canvas.getByLabelText("Time, Helsinki");
        await pressKeys("{Tab}{Tab}");
        await pressKeys("081500");
        await pressKeys("{Enter}");
        const readout = await canvas.findByText("Wed 9 Dec, 08:15:00");
        // Back to the hours, also from the AM and PM that a 12-hour locale draws; the first part stops them.
        await pressKeys("{ArrowLeft}{ArrowLeft}{ArrowLeft}");
        await pressKeys("094000");
        await expect(time).toHaveValue("09:40:00");

        answerWithPicture("2026-12-09T08:15:00+02:00");

        await waitFor(() => expect(readout).not.toHaveClass("animate-skeleton"));
        await expect(time).toHaveValue("09:40:00");
    },
});

/** An answer for another time than the one typed, as for the hour the spring's clock change skips, is shown. */
export const AnsweredWithAnotherTime = meta.story({
    beforeEach: () => {
        moveTo("2026-12-09T10:00:00+02:00");
    },
    play: async ({ canvas }) => {
        const time = canvas.getByLabelText("Time, Helsinki");
        await pressKeys("{Tab}{Tab}");
        await pressKeys("081500");
        await pressKeys("{Enter}");

        answerWithPicture("2026-12-09T09:15:00+02:00");

        await waitFor(() => expect(time).toHaveValue("09:15:00"));
    },
});

export const PressedGo = meta.story({
    beforeEach: () => {
        moveTo("2026-12-09T10:00:00+02:00");
    },
    play: async ({ canvas }) => {
        await pressKeys("{Tab}{Tab}");
        await pressKeys("081500");

        await clickPointer(canvas.getByRole("button", { name: "Go" }));

        await expect(canvas.getByText("Wed 9 Dec, 08:15:00")).toBeVisible();
        await expect(canvas.getByText("Done 1")).toBeVisible();
    },
});

export const Emptied = meta.story({
    beforeEach: () => {
        moveTo("2026-12-09T10:00:00+02:00");
    },
    play: async ({ canvas }) => {
        const time = canvas.getByLabelText("Time, Helsinki");

        await pressKeys("{Tab}{Tab}{Delete}");
        await expect(time).toHaveValue("");
        await pressKeys("{Enter}");
        await clickPointer(canvas.getByRole("button", { name: "Go" }));

        await expect(canvas.getByText("Wed 9 Dec, 10:00:00")).toBeVisible();
        await expect(canvas.getByText("Done 0")).toBeVisible();
        await expect(time).toHaveValue("");
    },
});
