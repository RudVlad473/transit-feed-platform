/*
 * What the stories of the past view's parts share: the two stores they read, set as each case needs them, and how a
 * panel's own part of the page is found.
 */

import { isNil } from "es-toolkit";
import { within } from "storybook/test";

import { useCursorStore } from "./cursor-store";
import { useRecordingHistoryStore } from "./recording-history-store";

/** The place a panel stands in, which hatches the screen or leaves it as it is. */
export const findPanelPlace = (heading: HTMLElement): Element => {
    const place = heading.closest("[data-panel-place]");
    if (isNil(place)) {
        throw new Error("the panel stands in no place");
    }
    return place;
};

/**
 * The panel's own part of the page, around its heading: its texts and its buttons. Only once it has risen, since it
 * starts unseen, which neither an assertion nor the accessibility scan may meet.
 */
export const findPanel = async (heading: HTMLElement) => {
    const column = heading.parentElement;
    if (isNil(column)) {
        throw new Error("the heading stands in no panel");
    }
    const animations = findPanelPlace(heading).getAnimations({ subtree: true });
    await Promise.all(animations.map((animation) => animation.finished));
    return within(column);
};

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
