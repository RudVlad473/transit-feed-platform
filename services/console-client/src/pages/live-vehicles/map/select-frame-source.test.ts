import { describe, expect, it } from "vitest";

import { selectFrameSource } from "./select-frame-source";

const live = { trails: [], haltRings: [], pastHaltRings: [], playheadSeconds: 97 };
const past = { trails: [], haltRings: [], pastHaltRings: [], playheadSeconds: 60 };

const GAP = { kind: "gap", startMs: 1796775000000, endMs: 1796784000000 } as const;
const BEFORE_HISTORY = { kind: "before-history", startMs: null } as const;
const UNRECORDED = { kind: "unrecorded", sinceMs: 1796775000000 } as const;

describe("selectFrameSource", () => {
    it("draws the live arrays at the live playhead while the cursor is live", () => {
        const source = selectFrameSource({ kind: "live" }, past, live);

        expect(source?.trails).toBe(live.trails);
        expect(source?.haltRings).toBe(live.haltRings);
        expect(source?.pastHaltRings).toBe(live.pastHaltRings);
        expect(source?.playheadSeconds).toBe(97);
    });

    it.each(["loading", "waiting", "shown"] as const)(
        "draws the held picture's arrays at its own playhead for a past moment that is %s",
        (kind) => {
            const source = selectFrameSource({ kind }, past, live);

            expect(source?.trails).toBe(past.trails);
            expect(source?.haltRings).toBe(past.haltRings);
            expect(source?.pastHaltRings).toBe(past.pastHaltRings);
            expect(source?.playheadSeconds).toBe(60);
        },
    );

    it("draws nothing new for a past moment that has no picture yet", () => {
        const source = selectFrameSource({ kind: "loading" }, null, live);

        expect(source).toBeNull();
    });

    it.each([GAP, BEFORE_HISTORY, UNRECORDED])("draws an empty map for a moment whose status is $kind", (status) => {
        const source = selectFrameSource(status, past, live);

        expect(source).toEqual({ trails: [], haltRings: [], pastHaltRings: [], playheadSeconds: 0 });
    });

    it("gives the same empty arrays every time, so that the layers are not uploaded again", () => {
        const first = selectFrameSource(GAP, past, live);

        const second = selectFrameSource(BEFORE_HISTORY, null, live);

        expect(second?.trails).toBe(first?.trails);
        expect(second?.haltRings).toBe(first?.haltRings);
        expect(second?.pastHaltRings).toBe(first?.pastHaltRings);
    });
});
