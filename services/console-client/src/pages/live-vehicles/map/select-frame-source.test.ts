import { describe, expect, it } from "vitest";

import { selectFrameSource } from "./select-frame-source";

const live = { trails: [], haltRings: [], pastHaltRings: [], playheadSeconds: 97 };
const past = { trails: [], haltRings: [], pastHaltRings: [], playheadSeconds: 60 };

describe("selectFrameSource", () => {
    it("draws the live arrays at the live playhead while the cursor is live", () => {
        const source = selectFrameSource({ target: { kind: "live" }, picture: past }, live);

        expect(source?.trails).toBe(live.trails);
        expect(source?.haltRings).toBe(live.haltRings);
        expect(source?.pastHaltRings).toBe(live.pastHaltRings);
        expect(source?.playheadSeconds).toBe(97);
    });

    it("draws the picture's arrays at its own playhead while the cursor is in the past", () => {
        const source = selectFrameSource({ target: { kind: "past", atMs: 1796969700000 }, picture: past }, live);

        expect(source?.trails).toBe(past.trails);
        expect(source?.haltRings).toBe(past.haltRings);
        expect(source?.pastHaltRings).toBe(past.pastHaltRings);
        expect(source?.playheadSeconds).toBe(60);
    });

    it("draws nothing new for a past moment that has no picture yet", () => {
        const source = selectFrameSource({ target: { kind: "past", atMs: 1796969700000 }, picture: null }, live);

        expect(source).toBeNull();
    });
});
