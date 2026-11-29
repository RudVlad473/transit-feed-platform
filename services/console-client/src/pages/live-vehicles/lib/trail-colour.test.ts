import { describe, expect, it } from "vitest";

import { trailColour } from "./trail-colour";

describe("trailColour", () => {
    it.each(["tram", "metro", "train", "ferry"])("colours a %s trail [253,128,93]", (mode) => {
        const colour = trailColour(mode);

        expect(colour).toEqual([253, 128, 93]);
    });

    it("colours a bus trail [23,184,190]", () => {
        const colour = trailColour("bus");

        expect(colour).toEqual([23, 184, 190]);
    });

    it("colours a mode it has not seen like the rail and water modes", () => {
        const colour = trailColour("ubus");

        expect(colour).toEqual([253, 128, 93]);
    });
});
