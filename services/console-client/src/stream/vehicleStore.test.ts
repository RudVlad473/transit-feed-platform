import { describe, expect, it } from "vitest";
import type { VehiclePositionEvent } from "../contracts/vehicle-position-event";
import { VehicleStore } from "./vehicleStore";

function position(overrides: Partial<VehiclePositionEvent> = {}): VehiclePositionEvent {
  return {
    operator_id: "0055",
    vehicle_number: "01216",
    mode: "tram",
    latitude: 60.1699,
    longitude: 24.9384,
    event_time: "2026-11-25T10:00:00Z",
    ingest_time: "2026-11-25T10:00:01Z",
    ...overrides,
  };
}

describe("VehicleStore", () => {
  it("is empty before any message", () => {
    expect(new VehicleStore().snapshot()).toEqual([]);
  });

  it("keeps one entry for the key operator_id/vehicle_number", () => {
    const store = new VehicleStore();

    store.apply(position());

    expect(store.snapshot()).toEqual([position()]);
  });

  it("replaces the entry of a vehicle when a newer message arrives", () => {
    const store = new VehicleStore();
    store.apply(position({ latitude: 60.1 }));

    store.apply(position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" }));

    expect(store.snapshot()).toEqual([
      position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" }),
    ]);
  });

  it("replaces the entry when the event time is equal, so the later arrival wins", () => {
    const store = new VehicleStore();
    store.apply(position({ latitude: 60.1 }));

    store.apply(position({ latitude: 60.2 }));

    expect(store.snapshot()).toEqual([position({ latitude: 60.2 })]);
  });

  it("keeps the newer entry when an older message arrives afterwards", () => {
    const store = new VehicleStore();
    store.apply(position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" }));

    store.apply(position({ latitude: 60.1, event_time: "2026-11-25T10:00:00Z" }));

    expect(store.snapshot()).toEqual([
      position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" }),
    ]);
  });

  it("gives two vehicles two entries ordered by key, whatever the arrival order", () => {
    const store = new VehicleStore();
    store.apply(position({ operator_id: "0055", vehicle_number: "01216" }));
    store.apply(position({ operator_id: "0012", vehicle_number: "00431" }));

    expect(store.snapshot().map((p) => `${p.operator_id}/${p.vehicle_number}`)).toEqual([
      "0012/00431",
      "0055/01216",
    ]);
  });

  it("does not merge vehicles whose number is equal under different operators", () => {
    const store = new VehicleStore();
    store.apply(position({ operator_id: "0055", vehicle_number: "00001" }));
    store.apply(position({ operator_id: "0012", vehicle_number: "00001" }));

    expect(store.snapshot()).toHaveLength(2);
  });

  it("returns a snapshot that later messages do not change", () => {
    const store = new VehicleStore();
    store.apply(position());
    const before = store.snapshot();

    store.apply(position({ vehicle_number: "09999" }));

    expect(before).toHaveLength(1);
    expect(store.snapshot()).toHaveLength(2);
  });
});
