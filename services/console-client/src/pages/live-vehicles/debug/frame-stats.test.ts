import { isNil } from "es-toolkit";
import { describe, expect, it } from "vitest";

import { calculateMedian, calculatePercentile, createFrameWindow, formatFrameWindow } from "./frame-stats";

const range = (count: number): number[] => Array.from({ length: count }, (_, index) => index + 1);

/** Feeds timestamps from 0 whose gaps are `intervals`; returns what the last frame returned. */
const feed = (window: ReturnType<typeof createFrameWindow>, intervals: readonly number[]) => {
    let timestamp = 0;
    let result = window.recordFrame(timestamp);
    for (const interval of intervals) {
        timestamp += interval;
        result = window.recordFrame(timestamp);
    }
    return result;
};

describe("percentile", () => {
    it.each([
        { name: "20 values", values: range(20), expected: 19 },
        { name: "10 values", values: range(10), expected: 10 },
        { name: "a single value", values: [5], expected: 5 },
    ])("takes the nearest rank, index ceil(p * n) - 1, of $name", ({ values, expected }) => {
        const percentile = calculatePercentile(values, 0.95);

        expect(percentile).toBe(expected);
    });
});

describe("median", () => {
    it("is the middle value of an odd count", () => {
        const median = calculateMedian([3, 1, 2]);

        expect(median).toBe(2);
    });

    it("is the mean of the two middle values of an even count", () => {
        const median = calculateMedian([4, 1, 3, 2]);

        expect(median).toBe(2.5);
    });
});

describe("createFrameWindow", () => {
    it("reports the p95 and the max of 100 frames of 16 ms and one of 48 ms", () => {
        // 100 * 16 + 48 = 1648 ms, so a window of 1648 ms closes on the last frame.
        const intervals = [...Array.from({ length: 50 }, () => 16), 48, ...Array.from({ length: 50 }, () => 16)];

        const result = feed(createFrameWindow({ windowMs: 1648 }), intervals);

        expect(result).toEqual({ frames: 101, frameP95Ms: 16, frameMaxMs: 48, drawMedianMs: null });
    });

    it("returns null until the window has run its length", () => {
        const window = createFrameWindow({ windowMs: 1000 });

        const result = feed(window, [400, 400]);

        expect(result).toBeNull();
    });

    it("reports n/a for every figure of a window of 29 frames", () => {
        const window = createFrameWindow({ windowMs: 290 });

        const result = feed(
            window,
            Array.from({ length: 29 }, () => 10),
        );

        expect(result).toEqual({ frames: 29, frameP95Ms: null, frameMaxMs: null, drawMedianMs: null });
    });

    it("reports the frame figures of a window of exactly 30 frames", () => {
        const window = createFrameWindow({ windowMs: 300 });

        const result = feed(
            window,
            Array.from({ length: 30 }, () => 10),
        );

        expect(result).toEqual({ frames: 30, frameP95Ms: 10, frameMaxMs: 10, drawMedianMs: null });
    });

    it("starts the next window from the frames after the closed one", () => {
        const window = createFrameWindow({ windowMs: 600 });
        feed(
            window,
            Array.from({ length: 30 }, () => 20),
        );

        let second = null;
        for (let step = 1; step <= 60; step += 1) {
            second = window.recordFrame(600 + step * 10);
        }

        expect(second).toEqual({ frames: 60, frameP95Ms: 10, frameMaxMs: 10, drawMedianMs: null });
    });

    it("reports the median delay from receipt to draw of the draws recorded in the window", () => {
        const window = createFrameWindow({ windowMs: 300 });
        window.recordDraws([1000, 1400], 1900);

        const result = feed(
            window,
            Array.from({ length: 30 }, () => 10),
        );

        // The delays are 1900 - 1000 = 900 and 1900 - 1400 = 500, whose median is 700.
        expect(result).toEqual({ frames: 30, frameP95Ms: 10, frameMaxMs: 10, drawMedianMs: 700 });
    });

    it("discards the frames of a window after reset", () => {
        const window = createFrameWindow({ windowMs: 300 });
        feed(
            window,
            Array.from({ length: 20 }, () => 10),
        );

        window.reset();
        /*
         * The first timestamp after a reset has no previous one, so the hidden gap is not an interval,
         * and the frames before the reset are not in the window that closes: exactly one window closes.
         */
        const results = [window.recordFrame(60_000)];
        for (let step = 1; step <= 30; step += 1) {
            results.push(window.recordFrame(60_000 + step * 10));
        }

        expect(results.filter((result) => !isNil(result))).toEqual([
            { frames: 30, frameP95Ms: 10, frameMaxMs: 10, drawMedianMs: null },
        ]);
    });
});

describe("formatFrameWindow", () => {
    it("writes the three figures with n/a for the draw median it does not have", () => {
        const line = formatFrameWindow({ frames: 101, frameP95Ms: 16, frameMaxMs: 48, drawMedianMs: null });

        expect(line).toBe("frame p95 16.0 ms | frame max 48.0 ms | draw median n/a");
    });

    it("rounds the draw median to whole milliseconds", () => {
        const line = formatFrameWindow({ frames: 300, frameP95Ms: 16.7, frameMaxMs: 33.4, drawMedianMs: 612.6 });

        expect(line).toBe("frame p95 16.7 ms | frame max 33.4 ms | draw median 613 ms");
    });

    it("writes n/a for every figure of an under-filled window", () => {
        const line = formatFrameWindow({ frames: 3, frameP95Ms: null, frameMaxMs: null, drawMedianMs: null });

        expect(line).toBe("frame p95 n/a | frame max n/a | draw median n/a");
    });
});
