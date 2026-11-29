import { describe, expect, it } from "vitest";

import { createPlayhead } from "./trail-playhead";

// The cases pass their own delay and ease, so they do not depend on what project.toml holds.
const SETTINGS = { delay_seconds: 3, ease: 0.2 };
describe("createPlayhead", () => {
    it("is 0 before any vehicle has reported", () => {
        const playhead = createPlayhead(SETTINGS);

        playhead.anchor({ newestEventSeconds: null, takenAtMs: 0 });

        expect(playhead.at(5000)).toBe(0);
    });

    it("starts 3 seconds behind the newest event time and then follows the wall clock", () => {
        const playhead = createPlayhead(SETTINGS);

        playhead.anchor({ newestEventSeconds: 7, takenAtMs: 1000 });

        expect(playhead.at(1000)).toBe(4);
        expect(playhead.at(3500)).toBe(6.5);
    });

    it("moves a fifth of the way to the next snapshot's target instead of jumping to it", () => {
        const playhead = createPlayhead(SETTINGS);
        playhead.anchor({ newestEventSeconds: 7, takenAtMs: 1000 });
        // A second later the newest event time is 1.5 s further on instead of 1 s: a target 0.5 s ahead.
        playhead.anchor({ newestEventSeconds: 8.5, takenAtMs: 2000 });

        // Without easing this would read 5.5; it reads 5 plus a fifth of the half second.
        expect(playhead.at(2000)).toBeCloseTo(5.1, 10);
    });

    it("converges on a lasting change of target over several snapshots", () => {
        const playhead = createPlayhead(SETTINGS);
        playhead.anchor({ newestEventSeconds: 7, takenAtMs: 1000 });
        for (let second = 2; second <= 40; second += 1) {
            // The event time now runs 0.5 s ahead of where the first snapshot put it, and stays there.
            playhead.anchor({ newestEventSeconds: 6 + second + 0.5, takenAtMs: second * 1000 });
        }

        expect(playhead.at(40_000)).toBeCloseTo(40 + 0.5 + 6 - 3, 3);
    });

    it("does not run backwards when a snapshot's target is earlier than the playhead", () => {
        const playhead = createPlayhead(SETTINGS);
        playhead.anchor({ newestEventSeconds: 7, takenAtMs: 1000 });
        const before = playhead.at(2000);

        playhead.anchor({ newestEventSeconds: 6, takenAtMs: 2000 });

        expect(playhead.at(2000)).toBeGreaterThanOrEqual(before);
    });
});
