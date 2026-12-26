/** A Recording gap: nothing is known of the moments between its two times. */
export type RecordingGap = {
    /** The last Ingest time before the gap. */
    readonly startMs: number;
    /** When data resumes. */
    readonly endMs: number;
};

export type RecordingHistory = {
    /** The first moment the history answers; null when nothing is recorded. It moves forward with time. */
    readonly historyStartMs: number | null;
    readonly gaps: readonly RecordingGap[];
};

/** What a reading of the recording history ends in. */
export const RECORDING_HISTORY_OUTCOME = {
    HISTORY: "history",
    /** No history yet: it may be asked again. */
    TRY_AGAIN: "try-again",
} as const;

export type RecordingHistoryOutcome =
    | { readonly kind: typeof RECORDING_HISTORY_OUTCOME.HISTORY; readonly history: RecordingHistory }
    | { readonly kind: typeof RECORDING_HISTORY_OUTCOME.TRY_AGAIN; readonly retryAfterMs: number };
