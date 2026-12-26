import { describe, expect, it } from "vitest";

import { createFlatView, createTiltedView } from "./create-map-view";

// A visitor's view: tilted, turned away from north and zoomed in somewhere north-east of the opening view.
const TURNED = { longitude: 24.95, latitude: 60.18, zoom: 14.2, pitch: 45, bearing: 20 };

describe("createFlatView", () => {
    it("looks straight down with north up at the same place and zoom", () => {
        const view = createFlatView(TURNED);

        expect(view).toEqual({ longitude: 24.95, latitude: 60.18, zoom: 14.2, pitch: 0, bearing: 0 });
    });
});

describe("createTiltedView", () => {
    it("gives the tilt and direction from before at the place and zoom where the flat view is then", () => {
        const movedWhileFlat = { longitude: 24.91, latitude: 60.21, zoom: 15.5, pitch: 0, bearing: 0 };

        const view = createTiltedView(movedWhileFlat, { pitch: 45, bearing: 20 });

        expect(view).toEqual({ longitude: 24.91, latitude: 60.21, zoom: 15.5, pitch: 45, bearing: 20 });
    });
});
