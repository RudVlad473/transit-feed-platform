import { CURSOR_KIND, type CursorTarget } from "./cursor-kind";
import { RECORDING_HISTORY_OUTCOME, type RecordingHistoryOutcome } from "./recording-history-outcome";
import { RECORDING_HISTORY_REQUEST } from "./recording-history-request";

/** How long to wait before the history is read again; null when nothing calls for another reading. */
export const calculateHistoryWaitMs = (
    outcome: RecordingHistoryOutcome,
    cursorKind: CursorTarget["kind"],
): number | null => {
    if (outcome.kind === RECORDING_HISTORY_OUTCOME.TRY_AGAIN) {
        return outcome.retryAfterMs;
    }
    return cursorKind === CURSOR_KIND.PAST ? RECORDING_HISTORY_REQUEST.REFRESH_INTERVAL_MS : null;
};
