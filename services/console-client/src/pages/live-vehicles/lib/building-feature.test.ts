import { describe, expect, it } from "vitest";

import { getBuildingHeight, isHidden3d } from "./building-feature";

describe("getBuildingHeight", () => {
    it("reads the height from render_height", () => {
        const height = getBuildingHeight({ render_height: 22 });

        expect(height).toBe(22);
    });

    it("reads a render_height of 0 as 0", () => {
        const height = getBuildingHeight({ render_height: 0 });

        expect(height).toBe(0);
    });

    it("gives a feature with no render_height a height of 0", () => {
        const height = getBuildingHeight({});

        expect(height).toBe(0);
    });
});

describe("isHidden3d", () => {
    it("hides a feature that has hide_3d", () => {
        const hidden = isHidden3d({ hide_3d: true });

        expect(hidden).toBe(true);
    });

    it("does not hide a feature whose hide_3d is false", () => {
        const hidden = isHidden3d({ hide_3d: false });

        expect(hidden).toBe(false);
    });

    it("does not hide a feature with no hide_3d", () => {
        const hidden = isHidden3d({});

        expect(hidden).toBe(false);
    });
});
