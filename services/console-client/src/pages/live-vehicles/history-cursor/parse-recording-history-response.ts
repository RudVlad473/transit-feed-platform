import { isNil, isNull, isPlainObject } from "es-toolkit";

import { parseRetryAfterMs, type RecordingHistory as RecordingHistoryMessage } from "@/shared/api";

import {
    RECORDING_HISTORY_OUTCOME,
    type RecordingGap,
    type RecordingHistory,
    type RecordingHistoryOutcome,
} from "./recording-history-outcome";
import { RECORDING_HISTORY_REQUEST } from "./recording-history-request";

const parseTimeMs = (value: unknown): number | null => {
    const timeMs = typeof value === "string" ? Date.parse(value) : Number.NaN;
    return Number.isFinite(timeMs) ? timeMs : null;
};

const extractGap = (value: unknown): RecordingGap[] => {
    if (!isPlainObject(value)) {
        return [];
    }
    const startMs = parseTimeMs(value.start_time);
    const endMs = parseTimeMs(value.end_time);
    return isNil(startMs) || isNil(endMs) ? [] : [{ startMs, endMs }];
};

/** The history a body holds, or null for a body that is none. */
const toRecordingHistory = (body: unknown): RecordingHistory | null => {
    if (!isPlainObject(body)) {
        return null;
    }
    const { history_start: start, recorded_until: until, gaps } = body as Partial<RecordingHistoryMessage>;
    const historyStartMs = parseTimeMs(start);
    // An unreadable start is not the null that says nothing is recorded.
    if (!Array.isArray(gaps) || (isNil(historyStartMs) && !isNull(start))) {
        return null;
    }
    // An unreadable newest moment only leaves unsaid that nothing was recorded after it.
    return { historyStartMs, recordedUntilMs: parseTimeMs(until), gaps: gaps.flatMap(extractGap) };
};

const parseBody = async (response: Response): Promise<unknown> => {
    try {
        return await response.json();
    } catch (error) {
        if (error instanceof SyntaxError) {
            return undefined;
        }
        throw error;
    }
};

/** Reads the answer about the recorded history. Every answer without one is one to ask again. */
export const parseRecordingHistoryResponse = async (response: Response): Promise<RecordingHistoryOutcome> => {
    if (response.ok) {
        const history = toRecordingHistory(await parseBody(response));
        if (!isNil(history)) {
            return { kind: RECORDING_HISTORY_OUTCOME.HISTORY, history };
        }
    }
    return {
        kind: RECORDING_HISTORY_OUTCOME.TRY_AGAIN,
        retryAfterMs: parseRetryAfterMs(
            response.headers.get("Retry-After"),
            RECORDING_HISTORY_REQUEST.DEFAULT_RETRY_AFTER_MS,
        ),
    };
};
