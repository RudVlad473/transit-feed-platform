import { describe, expect, it } from "vitest";

import { getTrailColour } from "./trail-colour";

describe("getTrailColour", () => {
    it.each([
        ["bus", [23, 184, 190]],
        ["tram", [253, 128, 93]],
        ["train", [178, 141, 255]],
        ["metro", [255, 87, 170]],
        ["ferry", [190, 214, 70]],
    ])("colours a %s trail %j", (mode, expected) => {
        const colour = getTrailColour(mode);

        expect(colour).toEqual(expected);
    });

    it.each(["constructor", "toString", "__proto__", "hasOwnProperty"])(
        "draws the Object.prototype name %s in the neutral colour, not a crash",
        (mode) => {
            const colour = getTrailColour(mode);

            expect(colour).toEqual([200, 200, 210]);
        },
    );

    it("draws a mode it has not seen in a neutral colour that no known mode uses", () => {
        const colour = getTrailColour("ubus");

        expect(colour).toEqual([200, 200, 210]);
        expect(["bus", "tram", "train", "metro", "ferry"].map((mode) => getTrailColour(mode))).not.toContainEqual(
            colour,
        );
    });
});
