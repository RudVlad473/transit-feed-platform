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
    /**
     * The newest moment that can be asked for; null when the server gives none. While nothing is recorded it stands
     * still, and the stretch after it is in no gap until data resumes.
     */
    readonly recordedUntilMs: number | null;
    readonly gaps: readonly RecordingGap[];
};

export type ReadRecordingHistory = RecordingHistory & {
    /** When it was read, by the server's clock: what it says of the newest moments holds for that time. */
    readonly readAtMs: number;
};

export const RECORDING_HISTORY_OUTCOME = {
    HISTORY: "history",
    /** No history yet: it may be asked again. */
    TRY_AGAIN: "try-again",
} as const;

export type RecordingHistoryOutcome =
    | { readonly kind: typeof RECORDING_HISTORY_OUTCOME.HISTORY; readonly history: RecordingHistory }
    | { readonly kind: typeof RECORDING_HISTORY_OUTCOME.TRY_AGAIN; readonly retryAfterMs: number };
