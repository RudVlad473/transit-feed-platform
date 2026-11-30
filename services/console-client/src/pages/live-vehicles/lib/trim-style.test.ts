import { type StyleSpecification } from "maplibre-gl";
import { describe, expect, it } from "vitest";

import { trimStyle } from "./trim-style";

const STYLE: StyleSpecification = {
    version: 8,
    name: "probe",
    sources: {},
    layers: [
        { id: "background", type: "background" },
        { id: "water", type: "fill", source: "s", "source-layer": "water" },
        { id: "road", type: "line", source: "s", "source-layer": "transportation" },
        { id: "road_name", type: "symbol", source: "s", "source-layer": "transportation_name" },
        { id: "place", type: "symbol", source: "s", "source-layer": "place" },
    ],
};

describe("trimStyle", () => {
    it("removes every layer of a dropped type and keeps the others in order", () => {
        const trimmed = trimStyle(STYLE, ["symbol"]);

        expect(trimmed.layers.map((layer) => layer.id)).toEqual(["background", "water", "road"]);
    });

    it("keeps the layers whole when nothing is dropped", () => {
        expect(trimStyle(STYLE, []).layers).toHaveLength(5);
    });

    it("leaves the rest of the style as it was", () => {
        const trimmed = trimStyle(STYLE, ["symbol"]);

        expect(trimmed.name).toBe("probe");
        expect(trimmed.version).toBe(8);
    });
});
