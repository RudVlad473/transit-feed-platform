import { describe, expect, it } from "vitest";

import { calculateStaleness } from "./staleness";

describe("calculateStaleness", () => {
    it.each([
        { name: "at exactly the threshold", serverNowMs: 20000, isStale: false, labelSeconds: 10 },
        { name: "one millisecond past the threshold", serverNowMs: 20001, isStale: true, labelSeconds: 10 },
        { name: "just under eleven seconds", serverNowMs: 20999, isStale: true, labelSeconds: 10 },
        { name: "with the clocks disagreeing", serverNowMs: 9000, isStale: false, labelSeconds: 0 },
    ])("measures from the newest Ingest time, $name", ({ serverNowMs, isStale, labelSeconds }) => {
        const input = { newestIngestMs: 10000, serverNowMs, pageStartServerMs: 0, thresholdSeconds: 10 };

        const staleness = calculateStaleness(input);

        expect(staleness).toEqual({ kind: "reporting", isStale, labelSeconds });
    });

    it.each([
        { name: "not stale at exactly the threshold", serverNowMs: 10000, isStale: false },
        { name: "stale one millisecond past it", serverNowMs: 10001, isStale: true },
    ])("measures from the page start before any report: $name", ({ serverNowMs, isStale }) => {
        const input = { newestIngestMs: null, serverNowMs, pageStartServerMs: 0, thresholdSeconds: 10 };

        const staleness = calculateStaleness(input);

        expect(staleness).toEqual({ kind: "no-data", isStale, labelSeconds: 10 });
    });
});
