import type { VehiclePositionEvent } from "../contracts/vehicle-position-event";
import { type VehicleMotion, vehicleKey } from "../stream/vehicleStore";
import { drawnPosition } from "./deadReckoning";

/** One dot: where it is drawn and whether its vehicle is stopped. */
export interface DrawnVehicle {
  readonly position: [number, number];
  readonly stopped: boolean;
}

/**
 * The dots for exactly the vehicles given (the table's, D-05), in the order given. A vehicle with a
 * motion entry is at its drawn position at `nowMs`; one without is where its report put it.
 */
export function drawnVehicles(
  vehicles: readonly VehiclePositionEvent[],
  motion: ReadonlyMap<string, VehicleMotion>,
  nowMs: number,
): DrawnVehicle[] {
  return vehicles.map((vehicle) => {
    const entry = motion.get(vehicleKey(vehicle));
    if (entry === undefined) {
      return { position: [vehicle.longitude, vehicle.latitude], stopped: false };
    }
    return {
      position: drawnPosition(entry.current, entry.previous, nowMs),
      stopped: entry.stopped,
    };
  });
}
