import { describe, expect, it } from "vitest";

import { createFrameLayers } from "./create-frame-layers";

describe("createFrameLayers", () => {
    const trails = [{ key: "a", mode: "bus", path: [], eventSeconds: [] }];

    it("returns the ground, the trails and the buildings in that order for any frame", () => {
        const layers = createFrameLayers(trails, 97, 60, 14);

        expect(layers.map((layer) => layer.id)).toEqual(["ground", "trails", "buildings"]);
    });

    it("gives the trails layer the trails, the playhead time and the trail length of the frame", () => {
        const layers = createFrameLayers(trails, 97, 60, 14);

        expect(layers[1]?.props).toMatchObject({
            id: "trails",
            data: [{ key: "a", mode: "bus", path: [], eventSeconds: [] }],
            currentTime: 97,
            trailLength: 60,
        });
    });

    it("hides the buildings below zoom 14", () => {
        const layers = createFrameLayers(trails, 97, 60, 13.9);

        expect(layers[2]?.props).toMatchObject({ id: "buildings", visible: false });
    });

    it("shows the buildings from zoom 14", () => {
        const layers = createFrameLayers(trails, 97, 60, 14);

        expect(layers[2]?.props).toMatchObject({ id: "buildings", visible: true });
    });
});
