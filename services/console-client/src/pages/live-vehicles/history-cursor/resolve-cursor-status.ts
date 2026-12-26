import { isNil } from "es-toolkit";

import { SNAPSHOT_OUTCOME } from "@/entities/vehicle";

import { calculateUnrecordedStretch } from "./calculate-unrecorded-stretch";
import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import { CURSOR_STATUS } from "./cursor-status-kind";
import type { ReadRecordingHistory, RecordingHistory } from "./recording-history-outcome";
import { resolvePastInstant } from "./resolve-past-instant";

export type CursorStatus =
    | {
          readonly kind:
              | typeof CURSOR_STATUS.LIVE
              | typeof CURSOR_STATUS.LOADING
              | typeof CURSOR_STATUS.WAITING
              | typeof CURSOR_STATUS.SHOWN;
      }
    | { readonly kind: typeof CURSOR_STATUS.GAP; readonly startMs: number; readonly endMs: number }
    | { readonly kind: typeof CURSOR_STATUS.UNRECORDED; readonly sinceMs: number | null }
    | { readonly kind: typeof CURSOR_STATUS.BEFORE_HISTORY; readonly startMs: number | null };

/** How the last lookup of the moment the cursor is at ended for good; null while none has. */
export type CursorAnswer = typeof SNAPSHOT_OUTCOME.PICTURE | typeof SNAPSHOT_OUTCOME.BEFORE_HISTORY | null;

/** What the recording history says of a past moment, or null when it leaves the answer to the lookup. */
const resolveRecordedStatus = (
    target: Extract<CursorTarget, { kind: typeof CURSOR_KIND.PAST }>,
    history: RecordingHistory,
): CursorStatus | null => {
    const { historyStartMs, gaps } = history;
    if (isNil(historyStartMs)) {
        return { kind: CURSOR_STATUS.BEFORE_HISTORY, startMs: null };
    }
    // A typed time has no instant to compare until its lookup is answered.
    if (!("atMs" in target)) {
        return null;
    }
    const { atMs } = target;
    if (atMs < historyStartMs) {
        return { kind: CURSOR_STATUS.BEFORE_HISTORY, startMs: historyStartMs };
    }
    // Both ends have data: the gap is what lies between them.
    const gap = gaps.find(({ startMs, endMs }) => startMs < atMs && atMs < endMs);
    return isNil(gap) ? null : { kind: CURSOR_STATUS.GAP, ...gap };
};

/** What the history says of why a past moment was refused, or null when it may still be answered. */
const resolveRefusedStatus = (
    target: Extract<CursorTarget, { kind: typeof CURSOR_KIND.PAST }>,
    history: ReadRecordingHistory,
): CursorStatus | null => {
    const stretch = calculateUnrecordedStretch(history);
    if (isNil(stretch)) {
        return null;
    }
    const atMs = resolvePastInstant(target);
    return stretch.startMs < atMs && atMs < stretch.endMs
        ? { kind: CURSOR_STATUS.UNRECORDED, sinceMs: stretch.newestMs }
        : null;
};

/**
 * What the page shows for the cursor: the one place that puts its target, the lookup and the recording history together.
 * The history stands over the lookup, since the server answers a moment in a gap with the picture as it was before. Of
 * what follows the newest recording it only says why the server refused: its newest moment can trail the answers.
 */
export const resolveCursorStatus = (
    cursor: { readonly target: CursorTarget; readonly answer: CursorAnswer; readonly refusals: number },
    history: ReadRecordingHistory | null,
): CursorStatus => {
    const { target, answer, refusals } = cursor;
    if (target.kind === CURSOR_KIND.LIVE) {
        return { kind: CURSOR_STATUS.LIVE };
    }
    const recorded = isNil(history) ? null : resolveRecordedStatus(target, history);
    if (!isNil(recorded)) {
        return recorded;
    }
    if (answer === SNAPSHOT_OUTCOME.BEFORE_HISTORY) {
        return { kind: CURSOR_STATUS.BEFORE_HISTORY, startMs: history?.historyStartMs ?? null };
    }
    if (answer === SNAPSHOT_OUTCOME.PICTURE) {
        return { kind: CURSOR_STATUS.SHOWN };
    }
    if (refusals === 0) {
        return { kind: CURSOR_STATUS.LOADING };
    }
    const unrecorded = isNil(history) ? null : resolveRefusedStatus(target, history);
    return unrecorded ?? { kind: CURSOR_STATUS.WAITING };
};

/** Whether the moment's picture is still to come: asked for the first time, or refused and asked again. */
export const isUnanswered = (status: CursorStatus): boolean =>
    status.kind === CURSOR_STATUS.LOADING || status.kind === CURSOR_STATUS.WAITING;

/** Whether nothing was recorded for the moment, so that there is no picture to show or to ask for. */
export const hasNoRecordedData = (status: CursorStatus): boolean =>
    status.kind === CURSOR_STATUS.GAP ||
    status.kind === CURSOR_STATUS.UNRECORDED ||
    status.kind === CURSOR_STATUS.BEFORE_HISTORY;
