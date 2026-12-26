import { expect, waitFor } from "storybook/test";

import preview from "#.storybook/preview";
import { SNAPSHOT_OUTCOME } from "@/entities/vehicle";

import { CursorAnnouncement } from "./cursor-announcement";
import { CURSOR_MOVE } from "./cursor-move-kind";
import { useCursorStore } from "./cursor-store";
import { answerWithPicture, moveCursorTo, resetCursor } from "./cursor-story-setup";
import { PastMark } from "./past-mark";
import { TimeReadout } from "./time-readout";

// Fri 11 Dec 2026, 14:32:07 in Helsinki.
const START_MS = Date.parse("2026-12-11T14:32:07+02:00");

// A present that a case can move on.
let presentMs = START_MS;
const readNowMs = () => presentMs;

/** The mark, with what a screen reader is told and the readout it stands beside on the page. */
const PastMarkDemo = () => (
    <div className="flex flex-col items-center gap-4">
        <PastMark readNowMs={readNowMs} />

        <CursorAnnouncement />

        <TimeReadout readNowMs={readNowMs} draggedTarget={null} />
    </div>
);

const meta = preview.meta({
    component: PastMarkDemo,
    beforeEach: () => {
        presentMs = START_MS;
        resetCursor();
    },
});

export const Live = meta.story({
    play: async ({ canvas }) => {
        await expect(canvas.queryByText(/Viewing the past/)).not.toBeInTheDocument();
        await expect(canvas.queryByText(/before now/)).not.toBeInTheDocument();
        await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
    },
});

/** A moment 30 h 17 min ago, whose picture has come. */
export const DayAgo = meta.story({
    beforeEach: () => {
        moveCursorTo("2026-12-10T08:15:07+02:00", START_MS);
        answerWithPicture("2026-12-10T08:15:07+02:00");
    },
    play: async ({ canvas }) => {
        const headline = canvas.getByText("Viewing the past").closest("p") as HTMLElement;
        const distance = canvas.getByText("1 day 6 h 17 min before now");

        await expect(headline).toHaveTextContent("Viewing the past · Helsinki time");
        await expect(canvas.getByRole("status").textContent).toBe("Showing Thu 10 Dec, 08:15:07");
        // Unclipped: neither line is wider than its box, and both stand inside the window.
        for (const line of [headline, distance]) {
            await expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth);
            await expect(line.getBoundingClientRect().left).toBeGreaterThanOrEqual(0);
            await expect(line.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
        }
    },
});

/** A day before the history, gone to by typing it: the server's answer names no instant for it. */
export const TypedBeforeHistory = meta.story({
    beforeEach: () => {
        useCursorStore
            .getState()
            .move({ kind: CURSOR_MOVE.LOCAL_TIME, date: "2026-12-04", time: "08:15:07" }, START_MS);
        useCursorStore.getState().receiveOutcome({ kind: SNAPSHOT_OUTCOME.BEFORE_HISTORY }, 0);
    },
    play: async ({ canvas }) => {
        await expect(canvas.getByText("7 days 6 h 17 min before now")).toBeVisible();
    },
});

/** While only the distance to now changes, a screen reader is told nothing. */
export const SecondsAgo = meta.story({
    beforeEach: () => {
        moveCursorTo("2026-12-11T14:31:27+02:00", START_MS);
        answerWithPicture("2026-12-11T14:31:27+02:00");
    },
    play: async ({ canvas }) => {
        const announcement = canvas.getByRole("status");
        const changes: MutationRecord[] = [];
        const observer = new MutationObserver((records) => {
            changes.push(...records);
        });
        observer.observe(announcement, { subtree: true, childList: true, characterData: true });
        await expect(canvas.getByText("40 s before now")).toBeVisible();

        presentMs += 1000;

        await waitFor(() => expect(canvas.getByText("41 s before now")).toBeVisible());
        observer.disconnect();
        await expect(changes).toHaveLength(0);
        await expect(announcement.textContent).toBe("Showing Fri 11 Dec, 14:31:27");
    },
});

/** A moment asked and not yet answered: said, and drawn as a skeleton, until its picture comes. */
export const Loading = meta.story({
    beforeEach: () => {
        moveCursorTo("2026-12-11T08:15:00+02:00", START_MS);
    },
    play: async ({ canvas }) => {
        const announcement = canvas.getByRole("status");
        const readout = canvas.getByText("Fri 11 Dec, 08:15:00");
        const distance = canvas.getByText("6 h 17 min before now");
        await expect(announcement.textContent).toBe("Loading Fri 11 Dec, 08:15:00");
        await expect(getComputedStyle(readout).animationName).toBe("skeleton");
        await expect(getComputedStyle(distance).animationName).toBe("skeleton");

        answerWithPicture("2026-12-11T08:15:00+02:00");

        await waitFor(() => expect(announcement.textContent).toBe("Showing Fri 11 Dec, 08:15:00"));
        await expect(getComputedStyle(canvas.getByText("Fri 11 Dec, 08:15:00")).animationName).toBe("none");
        await expect(getComputedStyle(canvas.getByText("6 h 17 min before now")).animationName).toBe("none");
    },
});
