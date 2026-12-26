import { parseRecordingHistoryResponse } from "./parse-recording-history-response";
import { RECORDING_HISTORY_OUTCOME, type RecordingHistoryOutcome } from "./recording-history-outcome";
import { RECORDING_HISTORY_REQUEST } from "./recording-history-request";

/** Asks console-server for the recording history; an expected failure is part of the outcome. */
export const fetchRecordingHistory = async (): Promise<RecordingHistoryOutcome> => {
    try {
        const response = await fetch(RECORDING_HISTORY_REQUEST.PATH, { cache: "no-store" });
        return await parseRecordingHistoryResponse(response);
    } catch (error) {
        // A TypeError is a request that did not reach the server, or an answer cut off on the way.
        if (error instanceof TypeError) {
            return {
                kind: RECORDING_HISTORY_OUTCOME.TRY_AGAIN,
                retryAfterMs: RECORDING_HISTORY_REQUEST.DEFAULT_RETRY_AFTER_MS,
            };
        }
        throw error;
    }
};
