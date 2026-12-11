import { describe, expect, it } from "vitest";

import { createPlayhead, type Playhead } from "./trail-playhead";

// The cases pass their own delay and ease, so they do not depend on what project.toml holds.
const SETTINGS = { delay_seconds: 3, ease: 0.2 };

/** A playhead anchored and read at 1 s of wall clock, where it stands at 4. */
const startedPlayhead = (): Playhead => {
    const playhead = createPlayhead(SETTINGS);
    playhead.anchor({ newestEventSeconds: 7, takenAtMs: 1000 });
    playhead.at(1000);
    return playhead;
};

describe("createPlayhead", () => {
    it("is 0 before any vehicle has reported", () => {
        const playhead = createPlayhead(SETTINGS);
        playhead.anchor({ newestEventSeconds: null, takenAtMs: 0 });

        const position = playhead.at(5000);

        expect(position).toBe(0);
    });

    it("starts 3 seconds behind the newest event time", () => {
        const playhead = createPlayhead(SETTINGS);
        playhead.anchor({ newestEventSeconds: 7, takenAtMs: 1000 });

        const position = playhead.at(1000);

        expect(position).toBe(4);
    });

    it("follows the wall clock while the target stays where it was", () => {
        const playhead = startedPlayhead();

        const position = playhead.at(3500);

        expect(position).toBe(6.5);
    });

    it("keeps within 10% of real time while the newest event time advances in uneven steps", () => {
        const playhead = startedPlayhead();
        // Batches of about 2 s read once a second: the newest event time stands still, then leaps.
        const newest = [7, 9, 9, 11, 11, 13, 13, 15];

        const positions = newest.map((newestEventSeconds, index) => {
            playhead.anchor({ newestEventSeconds, takenAtMs: (index + 1) * 1000 });
            return playhead.at((index + 2) * 1000);
        });

        const steps = positions.slice(1).map((position, index) => position - (positions[index] ?? 0));
        expect(Math.min(...steps)).toBeGreaterThanOrEqual(0.9 - 1e-9);
        expect(Math.max(...steps)).toBeLessThanOrEqual(1.1 + 1e-9);
    });

    it.each([
        { name: "a fifth of a small lead a second", newest: 8.25, expected: 5.05 },
        { name: "at most a tenth of a second a second for a large lead", newest: 9, expected: 5.1 },
        { name: "slower, never backwards, for an earlier target", newest: 7, expected: 4.9 },
    ])("gains $name", ({ newest, expected }) => {
        const playhead = startedPlayhead();
        playhead.anchor({ newestEventSeconds: newest, takenAtMs: 2000 });

        const position = playhead.at(2000);

        expect(position).toBeCloseTo(expected, 10);
    });

    it("converges on a lasting change of target", () => {
        const playhead = startedPlayhead();
        playhead.anchor({ newestEventSeconds: 8.5, takenAtMs: 2000 });
        for (let second = 2; second < 40; second += 1) {
            playhead.at(second * 1000);
        }

        const position = playhead.at(40_000);

        expect(position).toBeCloseTo(40 + 0.5 + 6 - 3, 2);
    });

    it("jumps to a target more than 5 seconds ahead", () => {
        const playhead = startedPlayhead();
        playhead.anchor({ newestEventSeconds: 100, takenAtMs: 2000 });

        const position = playhead.at(2000);

        expect(position).toBe(97);
    });

    it("does not run backwards when the target is far earlier than the playhead", () => {
        const playhead = startedPlayhead();
        playhead.anchor({ newestEventSeconds: -20, takenAtMs: 2000 });

        const position = playhead.at(2000);

        expect(position).toBeGreaterThanOrEqual(4);
    });
});
