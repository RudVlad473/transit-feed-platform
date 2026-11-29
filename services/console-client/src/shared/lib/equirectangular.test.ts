import { describe, expect, it } from "vitest";

import { metresBetween } from "./equirectangular";

describe("metresBetween", () => {
    it("measures 0.01 degree of latitude as 1111.95 m", () => {
        const metres = metresBetween([24.9384, 60.1699], [24.9384, 60.1799]);

        expect(metres).toBeCloseTo(1111.95, 2);
    });

    it("measures 0.01 degree of longitude at latitude 60 as 555.975 m", () => {
        const metres = metresBetween([24.9384, 60], [24.9484, 60]);

        expect(metres).toBeCloseTo(555.975, 2);
    });

    it("measures two equal points as 0 m", () => {
        const metres = metresBetween([24.9384, 60.1699], [24.9384, 60.1699]);

        expect(metres).toBe(0);
    });
});
