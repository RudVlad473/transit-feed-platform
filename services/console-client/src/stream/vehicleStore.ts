import type { VehiclePositionEvent } from "../contracts/vehicle-position-event";

function keyOf(message: VehiclePositionEvent): string {
  return `${message.operator_id}/${message.vehicle_number}`;
}

/** The latest message of each vehicle, keyed by operator_id/vehicle_number. */
export class VehicleStore {
  private readonly latest = new Map<string, VehiclePositionEvent>();

  /** A message older by event time than the one held is ignored; an equal one replaces it. */
  apply(message: VehiclePositionEvent): void {
    const key = keyOf(message);
    const held = this.latest.get(key);
    if (held !== undefined && Date.parse(message.event_time) < Date.parse(held.event_time)) {
      return;
    }
    this.latest.set(key, message);
  }

  /** The held messages ordered by key, as a new array on every call. */
  snapshot(): readonly VehiclePositionEvent[] {
    return [...this.latest.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([, message]) => message);
  }
}
