import { describe, expect, it } from "vitest";

import { createFrameLayers } from "./create-frame-layers";

describe("createFrameLayers", () => {
    const trails = [{ key: "a", mode: "bus", path: [], eventSeconds: [] }];
    const rings = [{ key: "a", mode: "bus", position: [24.94, 60.17] as const, startSeconds: 3, endSeconds: 1e9 }];
    const pastRings = [{ key: "a", mode: "bus", position: [24.94, 60.17] as const, startSeconds: 40, endSeconds: 60 }];

    it("returns the ground, trails, past halts, halts and buildings in that order for any frame", () => {
        const layers = createFrameLayers(trails, rings, pastRings, 97, 60, 14);

        expect(layers.map((layer) => layer.id)).toEqual(["ground", "trails", "past-halts", "halts", "buildings"]);
    });

    it("gives the trails layer the trails, the playhead time and the trail length of the frame", () => {
        const layers = createFrameLayers(trails, rings, pastRings, 97, 60, 14);

        expect(layers[1]?.props).toMatchObject({
            id: "trails",
            data: [{ key: "a", mode: "bus", path: [], eventSeconds: [] }],
            currentTime: 97,
            trailLength: 60,
        });
    });

    it("shows past halts ended within the trail's span before the playhead, fading at an unchanged size", () => {
        const layers = createFrameLayers(trails, rings, pastRings, 97, 60, 14);

        expect(layers[2]?.props).toMatchObject({
            filterRange: [37, 97],
            filterSoftRange: [97, 97],
            filterTransformSize: false,
        });
    });

    it("gives the past-halts layer the very array of rings it was handed", () => {
        const layers = createFrameLayers(trails, rings, pastRings, 97, 60, 14);

        expect(layers[2]?.props.data).toBe(pastRings);
    });

    it("fades a ring in over the 3 seconds after its start and out over the 3 seconds after its end", () => {
        const layers = createFrameLayers(trails, rings, pastRings, 12, 60, 14);

        expect(layers[3]?.props).toMatchObject({
            filterRange: [
                [-1e9, 12],
                [9, 1e9],
            ],
            filterSoftRange: [
                [-1e9, 9],
                [12, 1e9],
            ],
        });
    });

    it("gives the halts layer the very array of rings it was handed, so a frame uploads no data", () => {
        const layers = createFrameLayers(trails, rings, pastRings, 97, 60, 14);

        expect(layers[3]?.props.data).toBe(rings);
    });

    it("hides the buildings below zoom 14", () => {
        const layers = createFrameLayers(trails, rings, pastRings, 97, 60, 13.9);

        expect(layers[4]?.props).toMatchObject({ id: "buildings", visible: false });
    });

    it("shows the buildings from zoom 14", () => {
        const layers = createFrameLayers(trails, rings, pastRings, 97, 60, 14);

        expect(layers[4]?.props).toMatchObject({ id: "buildings", visible: true });
    });

    it.each([14, 16.5])("hides the buildings in the flat view at zoom %s", (zoom) => {
        const layers = createFrameLayers(trails, rings, pastRings, 97, 60, zoom, true);

        expect(layers[4]?.props).toMatchObject({ id: "buildings", visible: false });
    });
});
