import { describe, expect, it } from "vitest";
import type { VehicleFix } from "../stream/vehicleStore";
import { drawnPosition, reckonedPosition } from "./deadReckoning";

function fix(overrides: Partial<VehicleFix> = {}): VehicleFix {
  return {
    longitude: 24.9384,
    latitude: 60.1699,
    headingDegrees: 0,
    speedMs: 11.1195,
    receivedAtMs: 1000,
    ...overrides,
  };
}

describe("reckonedPosition", () => {
  it("moves a fix north along a heading of 0", () => {
    const position = reckonedPosition(fix(), 2000);

    expect(position[0]).toBeCloseTo(24.9384, 6);
    expect(position[1]).toBeCloseTo(60.17, 6);
  });

  it("moves a fix east along a heading of 90 at latitude 60", () => {
    const position = reckonedPosition(fix({ latitude: 60, headingDegrees: 90, speedMs: 5.55975 }), 2000);

    expect(position[0]).toBeCloseTo(24.9385, 6);
    expect(position[1]).toBeCloseTo(60, 6);
  });

  it("stops moving 1500 ms after the report", () => {
    const position = reckonedPosition(fix(), 6000);

    expect(position[1]).toBeCloseTo(60.17005, 6);
  });

  it("holds a fix with no speed still", () => {
    const position = reckonedPosition(fix({ speedMs: null }), 2000);

    expect(position).toEqual([24.9384, 60.1699]);
  });

  it("holds a fix with no heading still", () => {
    const position = reckonedPosition(fix({ headingDegrees: null }), 2000);

    expect(position).toEqual([24.9384, 60.1699]);
  });

  it("holds a fix with a speed of 0 still", () => {
    const position = reckonedPosition(fix({ speedMs: 0 }), 2000);

    expect(position).toEqual([24.9384, 60.1699]);
  });

  it("holds a fix with a negative speed still", () => {
    const position = reckonedPosition(fix({ speedMs: -5 }), 2000);

    expect(position).toEqual([24.9384, 60.1699]);
  });

  it("moves a fix at the speed limit (60)", () => {
    const position = reckonedPosition(fix({ speedMs: 60 }), 2000);

    expect(position[1]).toBeCloseTo(60.1699 + 0.00053959, 6);
  });

  it("holds a fix above the speed limit (61) still", () => {
    const position = reckonedPosition(fix({ speedMs: 61 }), 2000);

    expect(position).toEqual([24.9384, 60.1699]);
  });

  it("does not move backwards when the clock reads before the report", () => {
    const position = reckonedPosition(fix(), 500);

    expect(position[1]).toBeCloseTo(60.1699, 6);
  });
});

describe("drawnPosition", () => {
  const previous = fix({ receivedAtMs: 0 });
  const current = fix({ latitude: 60.17005, speedMs: 0, receivedAtMs: 1000 });

  it("draws a first fix where it was reported", () => {
    const position = drawnPosition(fix({ speedMs: 0 }), undefined, 1000);

    expect(position[0]).toBeCloseTo(24.9384, 6);
    expect(position[1]).toBeCloseTo(60.1699, 6);
  });

  it("starts from where the previous track had drawn the dot when the next report arrives", () => {
    const position = drawnPosition(current, previous, 1000);

    expect(position[1]).toBeCloseTo(60.17, 6);
  });

  it("is a quarter of the offset away halfway through the ease", () => {
    const position = drawnPosition(current, previous, 1200);

    expect(position[1]).toBeCloseTo(60.1700375, 6);
  });

  it("blends the longitude of the previous track as well as its latitude", () => {
    // At the arrival instant the previous track is 0.0001 degree east of 24.9384: 5.55975 m over
    // 111195 m per degree times the cosine of 60 degrees. The offset to the current fix's longitude
    // is therefore -0.0002, and halfway through the ease its weight is (1 - 0.5) squared, 0.25, so
    // the longitude is 24.9387 - 0.0002 * 0.25 = 24.93865.
    const eastbound = fix({ latitude: 60, headingDegrees: 90, speedMs: 5.55975, receivedAtMs: 0 });
    const arrived = fix({ longitude: 24.9387, latitude: 60, speedMs: 0, receivedAtMs: 1000 });

    const position = drawnPosition(arrived, eastbound, 1200);

    expect(position[0]).toBeCloseTo(24.93865, 6);
    expect(position[1]).toBeCloseTo(60, 6);
  });

  it("settles on the new fix's own track once the ease has passed", () => {
    const position = drawnPosition(current, previous, 1400);

    expect(position[1]).toBeCloseTo(60.17005, 6);
  });
});
