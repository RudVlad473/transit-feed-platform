import { sortBy } from "es-toolkit";
import { useEffect, useState } from "react";
import { expect, fireEvent, userEvent, waitFor } from "storybook/test";

import { pressKeys } from "#.storybook/keyboard";
import { clickPointer } from "#.storybook/pointer";
import preview from "#.storybook/preview";
import { Button } from "@/shared/ui";

import type { CursorTarget } from "./cursor-kind";
import { useCursorStore } from "./cursor-store";
import { useRecordingHistoryStore } from "./recording-history-store";
import { TimeReadout } from "./time-readout";
import { TimeTrack } from "./time-track";

const PRESENT_MS = Date.parse("2026-12-11T14:32:07+02:00");

const readPresentMs = () => PRESENT_MS;

/**
 * The track with the readout that follows it, as the time bar joins them. The count is of the moments the cursor was
 * set to, each of which is looked up (EP-01: read from the screen).
 */
const TimeTrackDemo = ({ readNowMs = readPresentMs }: { readonly readNowMs?: () => number }) => {
    const [draggedTarget, setDraggedTarget] = useState<CursorTarget | null>(null);
    const [askedCount, setAskedCount] = useState(0);
    useEffect(
        () =>
            useCursorStore.subscribe((state, previous) => {
                if (state.target !== previous.target) {
                    setAskedCount((count) => count + 1);
                }
            }),
        [],
    );
    const handleDrag = (target: CursorTarget | null) => {
        setDraggedTarget(target);
    };

    return (
        <div className="flex flex-col gap-3 pt-20">
            <TimeTrack readNowMs={readNowMs} draggedTarget={draggedTarget} onDrag={handleDrag} />

            <TimeReadout readNowMs={readNowMs} draggedTarget={draggedTarget} />

            <p>{`Moments asked: ${String(askedCount)}`}</p>
        </div>
    );
};

const meta = preview.meta({
    component: TimeTrackDemo,
    // The cursor and the history outlive a story, so each one starts from live with none read.
    beforeEach: () => {
        useCursorStore.getState().returnToLive();
        useRecordingHistoryStore.setState({ history: null });
    },
});

const requireElement = (element: Element | null | undefined): HTMLElement => {
    if (!(element instanceof HTMLElement)) {
        throw new TypeError("a part of the time track is missing");
    }
    return element;
};

/** The slider's pointer area, found from its input: the input, its thumb, the track, the control. */
const findControl = (input: HTMLElement) => requireElement(input.parentElement?.parentElement?.parentElement ?? null);

export const Live = meta.story({
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });

        await expect(input).toHaveAttribute("aria-valuetext", "Live, Fri 11 Dec, 14:32:07");
        // The right end: seven days of seconds.
        await expect(input).toHaveAttribute("aria-valuenow", "604800");
        await expect(input).toHaveAttribute("max", "604800");
        await expect(canvas.getByText("Fri 11 Dec, 14:32:07")).toBeVisible();
        await expect(canvas.getByText(/^← → 10 s/)).not.toBeVisible();
    },
});

/** A present that runs: a second after the page shows it, live shows the next one. */
export const Running = meta.story({
    render: () => {
        const startedAtMs = performance.now();
        return <TimeTrackDemo readNowMs={() => PRESENT_MS + (performance.now() - startedAtMs)} />;
    },
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });

        await waitFor(() => expect(input).toHaveAttribute("aria-valuetext", "Live, Fri 11 Dec, 14:32:09"), {
            // Measured 2.1 s (2026-12-26): the readout needs two seconds of the story's own clock.
            timeout: 4000,
        });
        await expect(canvas.getByText("Fri 11 Dec, 14:32:09")).toBeVisible();
    },
});

export const Past = meta.story({
    beforeEach: () => {
        useCursorStore.getState().move({ kind: "to", atMs: Date.parse("2026-12-11T08:15:00+02:00") }, PRESENT_MS);
    },
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });
        await expect(input).toHaveAttribute("aria-valuetext", "Fri 11 Dec, 08:15:00");

        await pressKeys("{Tab}{ArrowLeft}");
        await expect(input).toHaveAttribute("aria-valuetext", "Fri 11 Dec, 08:14:50");
        await expect(canvas.getByText("Fri 11 Dec, 08:14:50")).toBeVisible();

        await pressKeys("{Shift>}{ArrowRight}{/Shift}");
        await expect(input).toHaveAttribute("aria-valuetext", "Fri 11 Dec, 08:15:50");

        await pressKeys("{PageDown}");
        await expect(input).toHaveAttribute("aria-valuetext", "Fri 11 Dec, 07:15:50");

        await pressKeys("{PageUp}");
        await expect(input).toHaveAttribute("aria-valuetext", "Fri 11 Dec, 08:15:50");

        await pressKeys("{End}");
        await expect(input).toHaveAttribute("aria-valuetext", "Live, Fri 11 Dec, 14:32:07");

        // 60 s after the start of the track, which stands for the history's start while that is not known.
        await pressKeys("{Home}");
        await expect(input).toHaveAttribute("aria-valuetext", "Fri \u20074 Dec, 14:33:07");
    },
});

/** A typed time has its place on the track, and its steps, before any answer for it. */
export const Typed = meta.story({
    beforeEach: () => {
        useCursorStore.getState().move({ kind: "local-time", date: "2026-12-10", time: "14:32:07" }, PRESENT_MS);
    },
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });

        // A day before the right end.
        await expect(input).toHaveAttribute("aria-valuenow", "518400");
        await pressKeys("{Tab}{ArrowLeft}");
        await expect(input).toHaveAttribute("aria-valuetext", "Thu 10 Dec, 14:31:57");
    },
});

/** A history that starts two days into the track, with one gap on Wed 9 Dec from 02:10 to 04:40. */
export const GapAndYoungHistory = meta.story({
    beforeEach: () => {
        const gap = {
            startMs: Date.parse("2026-12-09T02:10:00+02:00"),
            endMs: Date.parse("2026-12-09T04:40:00+02:00"),
        };
        const history = {
            historyStartMs: Date.parse("2026-12-06T14:32:07+02:00"),
            recordedUntilMs: null,
            gaps: [gap],
        };
        useRecordingHistoryStore.getState().receiveHistory(history, PRESENT_MS);
    },
    play: async ({ canvas, canvasElement }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });
        const track = findControl(input).getBoundingClientRect();

        const marks = [...canvasElement.querySelectorAll<HTMLElement>("[data-unknown]")];
        const [young, gap] = marks.map((mark) => mark.getBoundingClientRect());
        await expect(marks).toHaveLength(2);
        for (const mark of marks) {
            await expect(getComputedStyle(mark).backgroundImage).toContain("repeating-linear-gradient");
        }
        // Two of the seven days are hatched from the left.
        await expect(young?.left).toBeCloseTo(track.left, 0);
        await expect(young?.width).toBeCloseTo((track.width * 2) / 7, 0);
        // The gap begins 4 days, 11 h 37 min 53 s after the track does, and is at least 5px wide.
        await expect(gap?.left).toBeCloseTo(track.left + (track.width * 387_473) / 604_800, 0);
        await expect(gap?.width).toBeGreaterThanOrEqual(5);

        const isWide = window.innerWidth >= 1152;
        if (isWide) {
            await expect(canvas.getByText("Wed 9 Dec")).toBeVisible();
            await expect(canvas.getByText("Wed")).not.toBeVisible();
        } else {
            await expect(canvas.getByText("Wed")).toBeVisible();
            await expect(canvas.getByText("Wed 9 Dec")).not.toBeVisible();
        }

        // A label with no room wraps below the row, which cuts it off; those in the row do not overlap.
        const row = requireElement(canvasElement.querySelector("[data-day-labels]")).getBoundingClientRect();
        const shown = [...canvasElement.querySelectorAll<HTMLElement>("[data-label]")]
            .map((label) => label.getBoundingClientRect())
            .filter((box) => box.width > 0 && box.top < row.bottom);
        const labels = sortBy(shown, [(box) => box.left]);
        // Seven midnights, and on the desktop the track's start.
        await expect(labels).toHaveLength(isWide ? 8 : 7);
        for (const [index, box] of labels.entries()) {
            await expect(box.right).toBeLessThanOrEqual(labels[index + 1]?.left ?? row.right + 0.5);
        }
    },
});

export const Dragging = meta.story({
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });
        const control = findControl(input);
        const box = control.getBoundingClientRect();
        const clientY = box.top + box.height / 2;
        const middle = { clientX: box.left + box.width / 2, clientY };
        const leftEnd = { clientX: box.left, clientY };
        const rightEnd = { clientX: box.right, clientY };
        const user = userEvent.setup();

        await user.pointer({ keys: "[MouseLeft>]", target: control, coords: middle });
        await waitFor(() => expect(input).toHaveAttribute("aria-valuetext", "Tue \u20078 Dec, 02:32:07"));
        await user.pointer({ target: control, coords: leftEnd });
        // While the pointer is down the readout follows and nothing is asked for.
        await expect(canvas.getByText("Fri 4 Dec, 14:32:07")).toBeVisible();
        await expect(canvas.getByText("Moments asked: 0")).toBeVisible();

        await user.pointer({ keys: "[/MouseLeft]", target: control, coords: leftEnd });
        await expect(canvas.getByText("Moments asked: 1")).toBeVisible();
        await expect(canvas.getByText("Fri 4 Dec, 14:32:07")).toBeVisible();

        // Dragged to the right end, the release is a return to live.
        await user.pointer({ keys: "[MouseLeft>]", target: control, coords: middle });
        await user.pointer({ target: control, coords: rightEnd });
        await user.pointer({ keys: "[/MouseLeft]", target: control, coords: rightEnd });
        await expect(input).toHaveAttribute("aria-valuetext", "Live, Fri 11 Dec, 14:32:07");
        await expect(canvas.getByText("Moments asked: 2")).toBeVisible();
    },
});

/** A present the story moves on by hand, while a finger holds the thumb still. */
const heldClock = { nowMs: PRESENT_MS };

export const ReleasedAfterAHold = meta.story({
    beforeEach: () => {
        heldClock.nowMs = PRESENT_MS;
    },
    render: () => <TimeTrackDemo readNowMs={() => heldClock.nowMs} />,
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });
        const control = findControl(input);
        const box = control.getBoundingClientRect();
        const middle = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
        const user = userEvent.setup();

        await user.pointer({ keys: "[MouseLeft>]", target: control, coords: middle });
        await waitFor(() => expect(input).toHaveAttribute("aria-valuenow", "302400"));
        heldClock.nowMs = PRESENT_MS + 5000;
        // The track's start has moved on by 5 s, and the held instant with it towards the left.
        await waitFor(() => expect(input).toHaveAttribute("aria-valuenow", "302395"));
        await user.pointer({ keys: "[/MouseLeft]", target: control, coords: middle });

        await expect(canvas.getByText("Moments asked: 1")).toBeVisible();
        await expect(canvas.getByText("Tue 8 Dec, 02:32:07")).toBeVisible();
    },
});

/** A screen reader sets the input's value with no drag before it. */
export const SetWithoutADrag = meta.story({
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });

        await fireEvent.change(input, { target: { value: "302400" } });

        await expect(canvas.getByText("Moments asked: 1")).toBeVisible();
        await expect(canvas.getByText("Tue 8 Dec, 02:32:07")).toBeVisible();
    },
});

/** A screen reader sets the value after a drag: what was dragged to no longer counts. */
export const SetAfterADrag = meta.story({
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });
        const control = findControl(input);
        const box = control.getBoundingClientRect();
        const middle = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
        const user = userEvent.setup();
        await user.pointer({ keys: "[MouseLeft>]", target: control, coords: middle });
        await user.pointer({ keys: "[/MouseLeft]", target: control, coords: middle });
        await expect(canvas.getByText("Moments asked: 1")).toBeVisible();

        await fireEvent.change(input, { target: { value: "518400" } });

        await expect(canvas.getByText("Moments asked: 2")).toBeVisible();
        await expect(canvas.getByText("Thu 10 Dec, 14:32:07")).toBeVisible();
    },
});

/** The track takes its own keys only: Tab goes on to what follows it. */
export const TabbedPast = meta.story({
    render: () => (
        <>
            <TimeTrackDemo />

            <Button>After the track</Button>
        </>
    ),
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });
        await pressKeys("{Tab}");
        await expect(input).toHaveFocus();

        await pressKeys("{Tab}");

        await expect(canvas.getByRole("button", { name: "After the track" })).toHaveFocus();
    },
});

export const Focused = meta.story({
    play: async ({ canvas }) => {
        const input = canvas.getByRole("slider", { name: "Time cursor, last 7 days" });
        const control = findControl(input);
        const hint = canvas.getByText(/^← → 10 s/);

        await pressKeys("{Tab}");
        await expect(input).toHaveFocus();
        if (window.innerWidth >= 1152) {
            await expect(hint).toBeVisible();
            await expect(hint).toHaveTextContent(
                /^← → 10 s · Shift \+ ← → 1 min · Page Up \/ Down 1 h · Home start of history · End live$/,
            );
        } else {
            // The phone's mock draws none.
            await expect(hint).not.toBeVisible();
        }

        input.blur();
        await clickPointer(control);
        await waitFor(() => expect(input).toHaveFocus());
        await expect(hint).not.toBeVisible();
    },
});
