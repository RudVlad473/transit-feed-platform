import { describe, expect, it } from "vitest";

import { trailPlayhead } from "./trail-playhead";

describe("trailPlayhead", () => {
    it("is 3 seconds behind the newest event time, plus the seconds since the snapshot was taken", () => {
        expect(trailPlayhead({ newestEventSeconds: 7, takenAtMs: 1000 }, 3500)).toBe(6.5);
    });

    it("is 3 seconds behind the newest event time at the moment the snapshot is taken", () => {
        expect(trailPlayhead({ newestEventSeconds: 7, takenAtMs: 1000 }, 1000)).toBe(4);
    });

    it("is 0 before any vehicle has reported", () => {
        expect(trailPlayhead({ newestEventSeconds: null, takenAtMs: 0 }, 5000)).toBe(0);
    });

    it("does not run backwards when the clock reads earlier than the snapshot", () => {
        expect(trailPlayhead({ newestEventSeconds: 7, takenAtMs: 1000 }, 500)).toBe(4);
    });
});
