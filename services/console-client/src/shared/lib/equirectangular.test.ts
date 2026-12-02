import { describe, expect, it } from "vitest";

import { calculateDistanceMetres } from "./equirectangular";

describe("calculateDistanceMetres", () => {
    it("measures 0.01 degree of latitude as 1111.95 m", () => {
        const metres = calculateDistanceMetres([24.9384, 60.1699], [24.9384, 60.1799]);

        expect(metres).toBeCloseTo(1111.95, 2);
    });

    it("measures 0.01 degree of longitude at latitude 60 as 555.975 m", () => {
        const metres = calculateDistanceMetres([24.9384, 60], [24.9484, 60]);

        expect(metres).toBeCloseTo(555.975, 2);
    });

    it("measures a diagonal at latitude 45 with the east part scaled by the cosine of the mean latitude", () => {
        // north 0.01 deg = 1111.95 m; east 0.01 deg = 1111.95 m * cos(45.005 deg) = 786.2 m; hypot = 1361.8 m
        const metres = calculateDistanceMetres([24.9384, 45], [24.9484, 45.01]);

        expect(metres).toBeCloseTo(1361.8, 1);
    });

    it("measures two equal points as 0 m", () => {
        const metres = calculateDistanceMetres([24.9384, 60.1699], [24.9384, 60.1699]);

        expect(metres).toBe(0);
    });
});
