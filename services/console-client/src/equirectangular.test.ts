import { describe, expect, it } from "vitest";
import { metresBetween, moveByMetres } from "./equirectangular";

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

describe("moveByMetres", () => {
  it("moves 11.1195 m north by 0.0001 degree of latitude", () => {
    const moved = moveByMetres([24.9384, 60.1699], 11.1195, 0);

    expect(moved[0]).toBeCloseTo(24.9384, 6);
    expect(moved[1]).toBeCloseTo(60.17, 6);
  });

  it("moves 5.55975 m east at latitude 60 by 0.0001 degree of longitude", () => {
    const moved = moveByMetres([24.9384, 60], 0, 5.55975);

    expect(moved[0]).toBeCloseTo(24.9385, 6);
    expect(moved[1]).toBeCloseTo(60, 6);
  });
});
