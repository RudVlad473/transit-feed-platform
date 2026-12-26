import { clamp, isNil } from "es-toolkit";

import { calculateUnrecordedStretch } from "./calculate-unrecorded-stretch";
import { CURSOR_LIMITS } from "./cursor-limits";
import { formatHelsinkiDay } from "./format-helsinki-time";
import { calculateHelsinkiMidnights } from "./helsinki-days";
import type { ReadRecordingHistory, RecordingGap } from "./recording-history-outcome";

/** The time track: its span, the Helsinki midnights on it, and the stretches nothing is known of. */
export type CursorTrack = {
    readonly startMs: number;
    readonly endMs: number;
    readonly ticks: readonly { readonly atMs: number; readonly label: string; readonly fraction: number }[];
    /** Stretches as fractions of the span, from its start. */
    readonly hatched: readonly { readonly from: number; readonly to: number }[];
};

/** The track as it stands at `nowMs`; nothing is marked on it before the history has been read. */
export const calculateCursorTrack = (nowMs: number, history: ReadRecordingHistory | null): CursorTrack => {
    const startMs = nowMs - CURSOR_LIMITS.SPAN_MS;
    const toFraction = (atMs: number): number => clamp((atMs - startMs) / CURSOR_LIMITS.SPAN_MS, 0, 1);

    const ticks = calculateHelsinkiMidnights(startMs, nowMs).map((atMs) => ({
        atMs,
        label: formatHelsinkiDay(atMs),
        fraction: toFraction(atMs),
    }));

    const toHatched = (unknown: readonly RecordingGap[]) =>
        unknown
            .map((stretch) => ({ from: toFraction(stretch.startMs), to: toFraction(stretch.endMs) }))
            // A stretch wholly before or after the span is cut to nothing.
            .filter(({ from, to }) => from < to);

    if (isNil(history)) {
        return { startMs, endMs: nowMs, ticks, hatched: [] };
    }
    const { historyStartMs, gaps } = history;
    const unrecorded = calculateUnrecordedStretch(history);
    const unknown = isNil(historyStartMs)
        ? [{ startMs, endMs: nowMs }]
        : [{ startMs, endMs: historyStartMs }, ...gaps, ...(isNil(unrecorded) ? [] : [unrecorded])];
    return { startMs, endMs: nowMs, ticks, hatched: toHatched(unknown) };
};
