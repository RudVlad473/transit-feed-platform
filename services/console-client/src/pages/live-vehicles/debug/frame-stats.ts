import { isNil } from "es-toolkit";

import { FRAME_WINDOW_DEFAULTS } from "./frame-window-defaults";

const P95 = 0.95;

/** The figures of one closed window; a figure is null when the window held too little to state it. */
export type FrameWindowResult = {
    readonly frames: number;
    readonly frameP95Ms: number | null;
    readonly frameMaxMs: number | null;
    readonly drawMedianMs: number | null;
};

export type FrameWindowOptions = {
    readonly windowMs?: number;
    readonly minFrames?: number;
};

export type FrameWindow = {
    /** Stores the interval since the previous timestamp; returns the closed window's figures when this frame ends it. */
    readonly recordFrame: (timestampMs: number) => FrameWindowResult | null;
    /** Adds, for each receipt time, the delay from that receipt to the draw at `drawnAtMs`. */
    readonly recordDraws: (receivedAtMs: readonly number[], drawnAtMs: number) => void;
    /** Discards the window, for a page that was hidden: the first interval after a return is the hidden time. */
    readonly reset: () => void;
};

/** The nearest-rank percentile of an ascending list: the value at index ceil(p * n) - 1. */
export const calculatePercentile = (sorted: readonly number[], p: number): number => {
    const index = Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1);
    return sorted[index] ?? Number.NaN;
};

/** The middle value, or the mean of the two middle values for an even count. */
export const calculateMedian = (values: readonly number[]): number => {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    const upper = sorted[middle] ?? Number.NaN;
    if (sorted.length % 2 === 1) {
        return upper;
    }
    return ((sorted[middle - 1] ?? Number.NaN) + upper) / 2;
};

const createAscendingCopy = (values: readonly number[]): number[] => [...values].sort((a, b) => a - b);

export const createFrameWindow = (options: FrameWindowOptions = {}): FrameWindow => {
    const windowMs = options.windowMs ?? FRAME_WINDOW_DEFAULTS.WINDOW_MS;
    const minFrames = options.minFrames ?? FRAME_WINDOW_DEFAULTS.MIN_FRAMES;
    let windowStartMs: number | null = null;
    let previousMs: number | null = null;
    let intervals: number[] = [];
    let drawDelays: number[] = [];

    const start = (): void => {
        intervals = [];
        drawDelays = [];
    };

    const close = (): FrameWindowResult => {
        const filled = intervals.length >= minFrames;
        const sorted = createAscendingCopy(intervals);
        return {
            frames: intervals.length,
            frameP95Ms: filled ? calculatePercentile(sorted, P95) : null,
            frameMaxMs: filled ? (sorted.at(-1) ?? null) : null,
            drawMedianMs: filled && drawDelays.length > 0 ? calculateMedian(drawDelays) : null,
        };
    };

    return {
        recordFrame: (timestampMs) => {
            windowStartMs ??= timestampMs;
            if (!isNil(previousMs)) {
                intervals.push(timestampMs - previousMs);
            }
            previousMs = timestampMs;
            if (timestampMs - windowStartMs < windowMs) {
                return null;
            }
            const result = close();
            windowStartMs = timestampMs;
            start();
            return result;
        },
        recordDraws: (receivedAtMs, drawnAtMs) => {
            for (const receivedMs of receivedAtMs) {
                drawDelays.push(drawnAtMs - receivedMs);
            }
        },
        reset: () => {
            windowStartMs = null;
            previousMs = null;
            start();
        },
    };
};

const formatFigure = (value: number | null, digits: number): string =>
    isNil(value) ? "n/a" : `${value.toFixed(digits)} ms`;

/** One line for the overlay and the console; n/a stands for a figure the window could not state. */
export const formatFrameWindow = (result: FrameWindowResult): string =>
    [
        `frame p95 ${formatFigure(result.frameP95Ms, 1)}`,
        `frame max ${formatFigure(result.frameMaxMs, 1)}`,
        `draw median ${formatFigure(result.drawMedianMs, 0)}`,
    ].join(" | ");
