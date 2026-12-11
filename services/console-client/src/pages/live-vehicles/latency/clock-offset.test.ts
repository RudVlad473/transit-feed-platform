import { describe, expect, it } from "vitest";

import { calculateClockSample, selectBestSample } from "./clock-offset";

describe("calculateClockSample", () => {
    it("measures the offset from the middle of the round trip", () => {
        const sample = calculateClockSample(1000, 5500, 1200);

        expect(sample).toEqual({ offsetMs: 4400, roundTripMs: 200 });
    });
});

describe("selectBestSample", () => {
    it("returns the sample with the smallest round trip, wherever it stands in the list", () => {
        const samples = [
            { offsetMs: 1, roundTripMs: 200 },
            { offsetMs: 2, roundTripMs: 80 },
            { offsetMs: 3, roundTripMs: 150 },
        ];

        const best = selectBestSample(samples);

        expect(best).toEqual({ offsetMs: 2, roundTripMs: 80 });
    });

    it("returns null for no samples", () => {
        const best = selectBestSample([]);

        expect(best).toBeNull();
    });
});
