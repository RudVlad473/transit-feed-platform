import { describe, expect, it } from "vitest";
import type { VehiclePositionEvent } from "../contracts/vehicle-position-event";
import type { VehicleMotion } from "../stream/vehicleStore";
import { drawnVehicles } from "./drawnVehicles";

function vehicle(overrides: Partial<VehiclePositionEvent> = {}): VehiclePositionEvent {
  return {
    operator_id: "0055",
    vehicle_number: "00001",
    mode: "bus",
    latitude: 60.1699,
    longitude: 24.9384,
    event_time: "2026-11-25T10:00:00Z",
    ingest_time: "2026-11-25T10:00:01Z",
    ...overrides,
  };
}

const MOVING_NORTH: VehicleMotion = {
  current: {
    longitude: 24.9384,
    latitude: 60.1699,
    headingDegrees: 0,
    speedMs: 11.1195,
    receivedAtMs: 1000,
  },
  previous: undefined,
  stopped: true,
};

describe("drawnVehicles", () => {
  it("draws a vehicle at its drawn position with the stopped flag of its motion", () => {
    const motion = new Map([["0055/00001", MOVING_NORTH]]);

    const drawn = drawnVehicles([vehicle()], motion, 2000);

    expect(drawn).toHaveLength(1);
    expect(drawn[0]?.position[0]).toBeCloseTo(24.9384, 6);
    expect(drawn[0]?.position[1]).toBeCloseTo(60.17, 6);
    expect(drawn[0]?.stopped).toBe(true);
  });

  it("draws a vehicle without a motion entry where its report put it and not stopped", () => {
    const drawn = drawnVehicles([vehicle({ longitude: 24.95, latitude: 60.18 })], new Map(), 2000);

    expect(drawn).toEqual([{ position: [24.95, 60.18], stopped: false }]);
  });

  it("draws only the vehicles it is given", () => {
    const motion = new Map([
      ["0055/00001", MOVING_NORTH],
      ["0055/00002", MOVING_NORTH],
    ]);

    const drawn = drawnVehicles([vehicle()], motion, 2000);

    expect(drawn).toHaveLength(1);
  });

  it("keeps the order it is given", () => {
    const vehicles = [
      vehicle({ vehicle_number: "00002", longitude: 24.96 }),
      vehicle({ vehicle_number: "00001", longitude: 24.95 }),
    ];

    const drawn = drawnVehicles(vehicles, new Map(), 2000);

    expect(drawn.map((entry) => entry.position[0])).toEqual([24.96, 24.95]);
  });
});
