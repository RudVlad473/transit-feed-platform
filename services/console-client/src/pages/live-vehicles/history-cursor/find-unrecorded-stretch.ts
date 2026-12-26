import { isNil } from "es-toolkit";

import { CURSOR_LIMITS } from "./cursor-limits";
import type { ReadRecordingHistory, RecordingGap } from "./recording-history-outcome";

/**
 * The stretch after the newest recording that the history already holds to be lost: what lies after it and was older
 * than any lag when the history was read. Null where the recording was no further behind than that. A gap says the
 * same once data has resumed.
 */
export const findUnrecordedStretch = ({
    historyStartMs,
    recordedUntilMs,
    readAtMs,
}: ReadRecordingHistory): RecordingGap | null => {
    if (isNil(historyStartMs) || isNil(recordedUntilMs)) {
        return null;
    }
    // The newest recording can lie before the history while little is recorded.
    const startMs = Math.max(recordedUntilMs, historyStartMs);
    const endMs = readAtMs - CURSOR_LIMITS.LONGEST_RECORDING_LAG_MS;
    return startMs < endMs ? { startMs, endMs } : null;
};
