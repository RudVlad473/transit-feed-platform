import { isNil } from "es-toolkit";

import { CURSOR_LIMITS } from "./cursor-limits";
import type { ReadRecordingHistory, RecordingGap } from "./recording-history-outcome";

export type UnrecordedStretch = RecordingGap & {
    /** The newest moment that can be asked for; null when it lies before the history, so that none can. */
    readonly newestMs: number | null;
};

/**
 * The stretch after the newest recording that the history already holds to be lost: what lies after it and was older
 * than any lag when the history was read. Null where the recording was no further behind than that. A gap says the
 * same once data has resumed.
 */
export const calculateUnrecordedStretch = ({
    historyStartMs,
    recordedUntilMs,
    readAtMs,
}: ReadRecordingHistory): UnrecordedStretch | null => {
    if (isNil(historyStartMs) || isNil(recordedUntilMs)) {
        return null;
    }
    // The newest recording can lie before the history while little is recorded.
    const newestMs = recordedUntilMs < historyStartMs ? null : recordedUntilMs;
    const startMs = newestMs ?? historyStartMs;
    const endMs = readAtMs - CURSOR_LIMITS.LONGEST_RECORDING_LAG_MS;
    return startMs < endMs ? { startMs, endMs, newestMs } : null;
};
