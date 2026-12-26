import type { RecordingHistory } from "./recording-history-outcome";

/** The time track: its span, the Helsinki midnights on it, and the stretches nothing is known of. */
export type CursorTrack = {
    readonly startMs: number;
    readonly endMs: number;
    readonly ticks: readonly { readonly atMs: number; readonly label: string; readonly fraction: number }[];
    /** Stretches as fractions of the span, from its start. */
    readonly hatched: readonly { readonly from: number; readonly to: number }[];
};

export const calculateCursorTrack = (_nowMs: number, _history: RecordingHistory | null): CursorTrack => ({
    startMs: 0,
    endMs: 0,
    ticks: [],
    hatched: [],
});
