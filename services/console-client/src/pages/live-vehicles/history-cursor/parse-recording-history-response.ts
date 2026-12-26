import type { RecordingHistoryOutcome } from "./recording-history-outcome";

export const parseRecordingHistoryResponse = (_response: Response): Promise<RecordingHistoryOutcome> =>
    Promise.resolve({ kind: "try-again", retryAfterMs: 0 });
