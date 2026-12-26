/* What the stories of the past view's parts share: the two stores they read, set as each case needs them. */

import { useCursorStore } from "./cursor-store";
import { useRecordingHistoryStore } from "./recording-history-store";

/** Puts the cursor back to live with no history read: both outlive a story. */
export const resetCursor = (): void => {
    useCursorStore.getState().returnToLive();
    useRecordingHistoryStore.setState({ history: null });
};

/** Takes the cursor to a moment, such as `2026-12-11T08:15:00+02:00`, as of the given present. */
export const moveCursorTo = (moment: string, presentMs: number): void => {
    useCursorStore.getState().move({ kind: "to", atMs: Date.parse(moment) }, presentMs);
};

/** Answers the lookup of the moment the cursor is at with a picture. */
export const answerWithPicture = (moment: string): void => {
    const picture = { atMs: Date.parse(moment), trails: [], haltRings: [], pastHaltRings: [], playheadSeconds: 0 };
    useCursorStore.getState().receiveOutcome({ kind: "picture", picture }, 0);
};

/** Refuses the moment the cursor is at, as a history that has not recorded it yet does. */
export const refuseLookup = (): void => {
    useCursorStore.getState().receiveOutcome({ kind: "try-again", retryAfterMs: 5000 }, 1);
};
