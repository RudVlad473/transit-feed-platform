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
    ingest_time: "2026-11-25T11:00:00Z",
    ...overrides,
  };
}

/** The Event time `seconds` after 10:00:00Z on the day the cases use. */
function eventTimeAtSecond(seconds: number): string {
  return new Date(Date.parse("2026-11-25T10:00:00Z") + seconds * 1000).toISOString();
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

describe("VehicleStore eviction", () => {
  it("evicts a vehicle whose newest Ingest time is more than the window behind the newest of any vehicle", () => {
    const store = new VehicleStore({ trailSeconds: 120 });
    store.apply(position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z", ingest_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:01Z", ingest_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ vehicle_number: "00002", event_time: "2026-11-25T10:02:00Z", ingest_time: "2026-11-25T10:02:01Z" }));
    store.apply(position({ vehicle_number: "00002", event_time: "2026-11-25T10:02:01Z", ingest_time: "2026-11-25T10:02:01Z" }));

    store.evictSilent();

    expect(store.snapshot().map((p) => p.vehicle_number)).toEqual(["00002"]);
    expect(store.trails().map((trail) => trail.key)).toEqual(["0055/00002"]);
  });

  it("keeps a vehicle whose newest Ingest time is exactly the window behind the newest", () => {
    const store = new VehicleStore({ trailSeconds: 120 });
    store.apply(position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z", ingest_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ vehicle_number: "00002", event_time: "2026-11-25T10:02:00Z", ingest_time: "2026-11-25T10:02:00Z" }));

    store.evictSilent();

    expect(store.snapshot().map((p) => p.vehicle_number)).toEqual(["00001", "00002"]);
  });

  it("evicts nothing when no vehicle has reported since", () => {
    const store = new VehicleStore({ trailSeconds: 120 });
    store.apply(position({ ingest_time: "2026-11-25T10:00:00Z" }));

    store.evictSilent();

    expect(store.snapshot().map((p) => p.vehicle_number)).toEqual(["01216"]);
  });

  it("evicts a silent vehicle although another vehicle's Ingest time does not parse", () => {
    const store = new VehicleStore({ trailSeconds: 120 });
    store.apply(position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z", ingest_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ vehicle_number: "00003", event_time: "2026-11-25T10:00:00Z", ingest_time: "not a time" }));
    store.apply(position({ vehicle_number: "00002", event_time: "2026-11-25T10:02:01Z", ingest_time: "2026-11-25T10:02:01Z" }));

    store.evictSilent();

    expect(store.snapshot().map((p) => p.vehicle_number)).toEqual(["00002", "00003"]);
  });
});

describe("VehicleStore motion", () => {
  it("records the fix of a report with the time it was received", () => {
    const store = new VehicleStore({ now: () => 5000 });

    store.apply(position({ heading_degrees: 90, speed_ms: 10 }));

    const motion = store.motion().get("0055/01216");
    expect(motion?.current).toEqual({
      longitude: 24.9384,
      latitude: 60.1699,
      headingDegrees: 90,
      speedMs: 10,
      receivedAtMs: 5000,
    });
    expect(motion?.previous).toBeUndefined();
  });

  it("keeps the previous fix beside the current one", () => {
    let nowMs = 5000;
    const store = new VehicleStore({ now: () => nowMs });
    store.apply(position({ event_time: "2026-11-25T10:00:00Z" }));
    nowMs = 6000;

    store.apply(position({ event_time: "2026-11-25T10:00:01Z" }));

    const motion = store.motion().get("0055/01216");
    expect(motion?.previous?.receivedAtMs).toBe(5000);
    expect(motion?.current.receivedAtMs).toBe(6000);
  });

  it("holds a report that broke the trail where it was reported, with no heading, speed or previous fix", () => {
    const store = new VehicleStore({ now: () => 5000 });
    store.apply(
      position({ event_time: "2026-11-25T10:00:00Z", heading_degrees: 90, speed_ms: 10 }),
    );

    store.apply(
      position({
        event_time: "2026-11-25T10:00:01Z",
        latitude: 60.1799,
        heading_degrees: 90,
        speed_ms: 10,
      }),
    );

    const motion = store.motion().get("0055/01216");
    expect(motion?.current.headingDegrees).toBeNull();
    expect(motion?.current.speedMs).toBeNull();
    expect(motion?.previous).toBeUndefined();
  });

  it("holds a same-time replacement that broke the trail where it was reported, with no heading, speed or previous fix", () => {
    const store = new VehicleStore({ now: () => 5000 });
    store.apply(
      position({ event_time: "2026-11-25T10:00:00Z", heading_degrees: 90, speed_ms: 10 }),
    );
    store.apply(
      position({ event_time: "2026-11-25T10:00:01Z", heading_degrees: 90, speed_ms: 10 }),
    );

    store.apply(
      position({
        event_time: "2026-11-25T10:00:01Z",
        latitude: 60.1799,
        heading_degrees: 90,
        speed_ms: 10,
      }),
    );

    const motion = store.motion().get("0055/01216");
    expect(motion?.current.headingDegrees).toBeNull();
    expect(motion?.current.speedMs).toBeNull();
    expect(motion?.previous).toBeUndefined();
  });

  it("keeps the heading and speed of a same-time replacement that stays within the allowed speed", () => {
    const store = new VehicleStore({ now: () => 5000 });
    store.apply(
      position({ event_time: "2026-11-25T10:00:00Z", heading_degrees: 90, speed_ms: 10 }),
    );
    store.apply(
      position({ event_time: "2026-11-25T10:00:01Z", heading_degrees: 90, speed_ms: 10 }),
    );

    store.apply(
      position({ event_time: "2026-11-25T10:00:01Z", heading_degrees: 90, speed_ms: 10 }),
    );

    const motion = store.motion().get("0055/01216");
    expect(motion?.current.headingDegrees).toBe(90);
    expect(motion?.current.speedMs).toBe(10);
  });

  it("keeps the heading and speed of a report whose event time does not parse", () => {
    const store = new VehicleStore({ now: () => 5000 });

    store.apply(position({ event_time: "not a time", heading_degrees: 90, speed_ms: 10 }));

    const motion = store.motion().get("0055/01216");
    expect(motion?.current.headingDegrees).toBe(90);
    expect(motion?.current.speedMs).toBe(10);
  });

  it("gives a missing heading and speed no value", () => {
    const store = new VehicleStore({ now: () => 5000 });

    store.apply(position());

    const motion = store.motion().get("0055/01216");
    expect(motion?.current.headingDegrees).toBeNull();
    expect(motion?.current.speedMs).toBeNull();
  });
});

describe("VehicleStore stopped", () => {
  function stoppedAfter(reports: readonly (readonly [string, number | null])[]): boolean | undefined {
    const store = new VehicleStore();
    for (const [eventTime, speed] of reports) {
      store.apply(position({ event_time: eventTime, speed_ms: speed }));
    }
    return store.motion().get("0055/01216")?.stopped;
  }

  it("marks a vehicle stopped once its speed has stayed below the limit for the whole spell", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", speed_ms: 0.2 }));
    store.apply(position({ event_time: "2026-11-25T10:00:05Z", speed_ms: 0.2 }));

    store.apply(position({ event_time: "2026-11-25T10:00:10Z", speed_ms: 0.1 }));

    expect(store.motion().get("0055/01216")?.stopped).toBe(true);
  });

  it("does not mark a vehicle stopped 9 s into a slow spell", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", speed_ms: 0.2 }));
    store.apply(position({ event_time: "2026-11-25T10:00:05Z", speed_ms: 0.2 }));

    store.apply(position({ event_time: "2026-11-25T10:00:09Z", speed_ms: 0.1 }));

    expect(store.motion().get("0055/01216")?.stopped).toBe(false);
  });

  it("does not count a speed of exactly the limit as slow", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", speed_ms: 0.5 }));

    store.apply(position({ event_time: "2026-11-25T10:00:10Z", speed_ms: 0.5 }));

    expect(store.motion().get("0055/01216")?.stopped).toBe(false);
  });

  it("counts a speed just under the limit as slow", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", speed_ms: 0.49 }));

    store.apply(position({ event_time: "2026-11-25T10:00:10Z", speed_ms: 0.49 }));

    expect(store.motion().get("0055/01216")?.stopped).toBe(true);
  });

  it("unmarks a vehicle when it speeds up", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", speed_ms: 0.2 }));
    store.apply(position({ event_time: "2026-11-25T10:00:10Z", speed_ms: 0.2 }));

    store.apply(position({ event_time: "2026-11-25T10:00:11Z", speed_ms: 3 }));

    expect(store.motion().get("0055/01216")?.stopped).toBe(false);
  });

  it("never marks a vehicle whose speed is missing", () => {
    const stopped = stoppedAfter([
      ["2026-11-25T10:00:00Z", null],
      ["2026-11-25T10:00:10Z", null],
      ["2026-11-25T10:00:20Z", null],
    ]);

    expect(stopped).toBe(false);
  });

  it("restarts the spell after a report with no speed", () => {
    const stopped = stoppedAfter([
      ["2026-11-25T10:00:00Z", 0.2],
      ["2026-11-25T10:00:05Z", null],
      ["2026-11-25T10:00:10Z", 0.2],
    ]);

    expect(stopped).toBe(false);
  });

  it("starts a vehicle's motion afresh when it reports again after it was evicted", () => {
    const store = new VehicleStore({ trailSeconds: 120 });
    store.apply(
      position({
        vehicle_number: "00001",
        event_time: "2026-11-25T10:00:00Z",
        ingest_time: "2026-11-25T10:00:00Z",
        speed_ms: 0.2,
      }),
    );
    store.apply(
      position({
        vehicle_number: "00001",
        event_time: "2026-11-25T10:00:10Z",
        ingest_time: "2026-11-25T10:00:10Z",
        speed_ms: 0.2,
      }),
    );
    store.apply(
      position({
        vehicle_number: "00002",
        event_time: "2026-11-25T10:02:30Z",
        ingest_time: "2026-11-25T10:02:30Z",
      }),
    );
    store.evictSilent();

    store.apply(
      position({
        vehicle_number: "00001",
        event_time: "2026-11-25T10:03:00Z",
        ingest_time: "2026-11-25T10:03:00Z",
        speed_ms: 0.2,
      }),
    );

    const motion = store.motion().get("0055/00001");
    expect(motion?.previous).toBeUndefined();
    expect(motion?.stopped).toBe(false);
  });
});

describe("VehicleStore trails", () => {
  it("has no trail before a vehicle has two positions", () => {
    const store = new VehicleStore();

    store.apply(position());

    expect(store.trails()).toEqual([]);
  });

  it("joins the positions of one vehicle into a path, counted in event seconds from the first report", () => {
    const store = new VehicleStore();
    store.apply(position({ longitude: 24.9384, latitude: 60.1699 }));

    store.apply(
      position({ longitude: 24.939, latitude: 60.17, event_time: "2026-11-25T10:00:05Z" }),
    );

    expect(store.trails()).toEqual([
      {
        key: "0055/01216",
        mode: "tram",
        path: [
          [24.9384, 60.1699],
          [24.939, 60.17],
        ],
        eventSeconds: [0, 5],
      },
    ]);
  });

  it("measures event seconds from the first report of any vehicle, not of its own", () => {
    const store = new VehicleStore();
    store.apply(position({ vehicle_number: "00001" }));
    store.apply(position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:20Z" }));

    store.apply(position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:30Z" }));

    expect(store.trails()[0]?.eventSeconds).toEqual([20, 30]);
  });

  it("leaves an older report out of the trail", () => {
    const store = new VehicleStore();
    store.apply(position({ longitude: 24.9384, event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ longitude: 24.9386, event_time: "2026-11-25T10:00:10Z" }));

    store.apply(position({ longitude: 24.9385, event_time: "2026-11-25T10:00:05Z" }));

    expect(store.trails()[0]?.eventSeconds).toEqual([0, 10]);
  });

  it("replaces the last point when a report has the same event time", () => {
    const store = new VehicleStore();
    store.apply(position({ longitude: 24.9384, event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ longitude: 24.9385, event_time: "2026-11-25T10:00:05Z" }));

    store.apply(position({ longitude: 24.9386, event_time: "2026-11-25T10:00:05Z" }));

    expect(store.trails()[0]?.path).toEqual([
      [24.9384, 60.1699],
      [24.9386, 60.1699],
    ]);
  });

  it("drops points older than the trail window behind the newest report", () => {
    // Reports are at most TRAIL.MAX_GAP_SECONDS apart, so no break hides the window's effect.
    const store = new VehicleStore({ trailSeconds: 15, maxPoints: 100 });
    store.apply(position({ event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ event_time: "2026-11-25T10:00:10Z" }));
    store.apply(position({ event_time: "2026-11-25T10:00:20Z" }));

    store.apply(position({ event_time: "2026-11-25T10:00:30Z" }));

    expect(store.trails()[0]?.eventSeconds).toEqual([20, 30]);
  });

  it("keeps a point exactly the trail window behind the newest report", () => {
    const store = new VehicleStore({ trailSeconds: 10 });
    store.apply(position({ event_time: "2026-11-25T10:00:00Z" }));

    store.apply(position({ event_time: "2026-11-25T10:00:10Z" }));

    expect(store.trails()[0]?.eventSeconds).toEqual([0, 10]);
  });

  it("drops a point one second beyond the trail window behind the newest report", () => {
    const store = new VehicleStore({ trailSeconds: 10 });
    store.apply(position({ event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ event_time: "2026-11-25T10:00:01Z" }));

    store.apply(position({ event_time: "2026-11-25T10:00:11Z" }));

    expect(store.trails()[0]?.eventSeconds).toEqual([1, 11]);
  });

  it("keeps 180 seconds of a trail reported once a second", () => {
    const store = new VehicleStore();
    for (let second = 0; second < 180; second += 1) {
      store.apply(position({ event_time: eventTimeAtSecond(second) }));
    }

    store.apply(position({ event_time: eventTimeAtSecond(180) }));

    expect(store.trails()[0]?.eventSeconds).toHaveLength(181);
    expect(store.trails()[0]?.eventSeconds[0]).toBe(0);
  });

  it("keeps at most the newest maxPoints points of a vehicle", () => {
    const store = new VehicleStore({ trailSeconds: 3600, maxPoints: 3 });
    store.apply(position({ event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ event_time: "2026-11-25T10:00:01Z" }));
    store.apply(position({ event_time: "2026-11-25T10:00:02Z" }));
    store.apply(position({ event_time: "2026-11-25T10:00:03Z" }));

    store.apply(position({ event_time: "2026-11-25T10:00:04Z" }));

    expect(store.trails()[0]?.eventSeconds).toEqual([2, 3, 4]);
  });

  it("keeps a separate trail per vehicle, ordered by key", () => {
    const store = new VehicleStore();
    store.apply(position({ vehicle_number: "09999", event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ vehicle_number: "09999", event_time: "2026-11-25T10:00:01Z" }));
    store.apply(position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" }));

    store.apply(position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:01Z" }));

    expect(store.trails().map((trail) => trail.key)).toEqual(["0055/00001", "0055/09999"]);
  });

  it("carries the mode of its vehicle on each trail", () => {
    const store = new VehicleStore();
    store.apply(position({ vehicle_number: "09999", mode: "tram", event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ vehicle_number: "09999", mode: "tram", event_time: "2026-11-25T10:00:01Z" }));
    store.apply(position({ vehicle_number: "00001", mode: "bus", event_time: "2026-11-25T10:00:00Z" }));

    store.apply(position({ vehicle_number: "00001", mode: "bus", event_time: "2026-11-25T10:00:01Z" }));

    expect(store.trails().map((trail) => [trail.key, trail.mode])).toEqual([
      ["0055/00001", "bus"],
      ["0055/09999", "tram"],
    ]);
  });

  it("returns trails that later messages do not change", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ event_time: "2026-11-25T10:00:01Z" }));
    const before = store.trails();

    store.apply(position({ event_time: "2026-11-25T10:00:02Z" }));

    expect(before[0]?.eventSeconds).toEqual([0, 1]);
    expect(store.trails()[0]?.eventSeconds).toEqual([0, 1, 2]);
  });

  it("has no newest event time before any report", () => {
    expect(new VehicleStore().newestEventSeconds()).toBeNull();
  });

  it("reports the newest event time of any vehicle in seconds from the first report", () => {
    const store = new VehicleStore();
    store.apply(position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" }));

    store.apply(position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:07Z" }));

    expect(store.newestEventSeconds()).toBe(7);
  });

  it("keeps the newest event time when an older report arrives afterwards", () => {
    const store = new VehicleStore();
    store.apply(position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:07Z" }));

    store.apply(position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:03Z" }));

    expect(store.newestEventSeconds()).toBe(7);
  });

  it("caps the Event time of a report at its Ingest time plus the allowed lead, so one fast clock does not move the playhead", () => {
    const store = new VehicleStore();
    store.apply(position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:05Z" }));

    store.apply(
      position({
        vehicle_number: "00003",
        event_time: "2026-11-25T10:10:00Z",
        ingest_time: "2026-11-25T10:00:07Z",
      }),
    );

    expect(store.newestEventSeconds()).toBe(12);
  });

  it("caps the Event time of a first report that is ahead of its Ingest time, so it does not fix the timeline origin ahead of the others", () => {
    const store = new VehicleStore();
    store.apply(
      position({
        vehicle_number: "00001",
        event_time: "2026-11-25T10:10:00Z",
        ingest_time: "2026-11-25T10:00:01Z",
      }),
    );
    store.apply(position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:02Z" }));

    store.apply(position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:07Z" }));

    expect(store.trails()[0]?.eventSeconds).toEqual([-4, 1]);
  });

  it("does not let a report with an unparseable event time fix the timeline origin", () => {
    const store = new VehicleStore();
    store.apply(position({ vehicle_number: "00009", event_time: "not a time" }));
    store.apply(position({ event_time: "2026-11-25T10:00:00Z" }));

    store.apply(position({ event_time: "2026-11-25T10:00:05Z" }));

    expect(store.trails()).toEqual([
      {
        key: "0055/01216",
        mode: "tram",
        path: [
          [24.9384, 60.1699],
          [24.9384, 60.1699],
        ],
        eventSeconds: [0, 5],
      },
    ]);
  });

  it("does not let a report with an unparseable event time move the newest event time", () => {
    const store = new VehicleStore();
    store.apply(position({ vehicle_number: "00009", event_time: "not a time" }));
    store.apply(position({ event_time: "2026-11-25T10:00:00Z" }));

    store.apply(position({ event_time: "2026-11-25T10:00:05Z" }));

    expect(store.newestEventSeconds()).toBe(5);
  });

  it("starts a new trail at the report that arrives more than the allowed gap after the previous one", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ event_time: "2026-11-25T10:00:01Z" }));
    store.apply(position({ event_time: "2026-11-25T10:00:12Z" }));

    store.apply(position({ event_time: "2026-11-25T10:00:13Z" }));

    expect(store.trails().map((trail) => trail.eventSeconds)).toEqual([
      [0, 1],
      [12, 13],
    ]);
  });

  it("joins reports exactly the allowed gap apart", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z" }));

    store.apply(position({ event_time: "2026-11-25T10:00:10Z" }));

    expect(store.trails().map((trail) => trail.eventSeconds)).toEqual([[0, 10]]);
  });

  it("starts a new trail at a report whose move implies more than the allowed speed", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", latitude: 60.1699 }));
    store.apply(position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.1699 }));
    store.apply(position({ event_time: "2026-11-25T10:00:02Z", latitude: 60.1799 }));

    store.apply(position({ event_time: "2026-11-25T10:00:03Z", latitude: 60.1799 }));

    expect(store.trails().map((trail) => trail.eventSeconds)).toEqual([
      [0, 1],
      [2, 3],
    ]);
  });

  it("starts a new trail at a same-time replacement whose move implies more than the allowed speed", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", latitude: 60.1699 }));
    store.apply(position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.1699 }));

    store.apply(position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.1799 }));

    expect(store.trails()).toEqual([]);
  });

  it("joins a trail again when a same-time replacement comes back within the allowed speed", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", latitude: 60.1699 }));
    store.apply(position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.1799 }));

    store.apply(position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.17 }));

    expect(store.trails().map((trail) => trail.eventSeconds)).toEqual([[0, 1]]);
  });

  it("joins a move that implies 58.9 m/s", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", latitude: 60.1699 }));

    store.apply(position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.17043 }));

    expect(store.trails().map((trail) => trail.eventSeconds)).toEqual([[0, 1]]);
  });

  it("joins a move that implies exactly 60 m/s", () => {
    const store = new VehicleStore();
    // 0.0016187778227438284 degrees times 111195 m per degree is exactly 180 m in double
    // arithmetic: 60 m/s over 3 s (checked with node on 2026-11-29).
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", latitude: 0 }));

    store.apply(
      position({ event_time: "2026-11-25T10:00:03Z", latitude: 0.0016187778227438284 }),
    );

    expect(store.trails().map((trail) => trail.eventSeconds)).toEqual([[0, 3]]);
  });

  it("keeps only the path points inside the trail window", () => {
    const store = new VehicleStore({ trailSeconds: 15, maxPoints: 100 });
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", longitude: 24.9384 }));
    store.apply(position({ event_time: "2026-11-25T10:00:10Z", longitude: 24.9385 }));
    store.apply(position({ event_time: "2026-11-25T10:00:20Z", longitude: 24.9386 }));

    store.apply(position({ event_time: "2026-11-25T10:00:30Z", longitude: 24.9387 }));

    expect(store.trails()[0]?.path).toEqual([
      [24.9386, 60.1699],
      [24.9387, 60.1699],
    ]);
  });

  it("gives each run of a broken trail its own path points", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", longitude: 24.9384 }));
    store.apply(position({ event_time: "2026-11-25T10:00:01Z", longitude: 24.9385 }));
    store.apply(position({ event_time: "2026-11-25T10:00:12Z", longitude: 24.9386 }));

    store.apply(position({ event_time: "2026-11-25T10:00:13Z", longitude: 24.9387 }));

    expect(store.trails().map((trail) => trail.path)).toEqual([
      [
        [24.9384, 60.1699],
        [24.9385, 60.1699],
      ],
      [
        [24.9386, 60.1699],
        [24.9387, 60.1699],
      ],
    ]);
  });

  it("replaces the last point of a three-point trail when a report repeats its event time", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", longitude: 24.9384 }));
    store.apply(position({ event_time: "2026-11-25T10:00:05Z", longitude: 24.9385 }));
    store.apply(position({ event_time: "2026-11-25T10:00:10Z", longitude: 24.9386 }));

    store.apply(position({ event_time: "2026-11-25T10:00:10Z", longitude: 24.9387 }));

    expect(store.trails()[0]?.path).toEqual([
      [24.9384, 60.1699],
      [24.9385, 60.1699],
      [24.9387, 60.1699],
    ]);
  });

  it("orders the trails of three vehicles by key whatever their arrival order", () => {
    const store = new VehicleStore();
    store.apply(position({ vehicle_number: "09999", event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ vehicle_number: "05555", event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ vehicle_number: "09999", event_time: "2026-11-25T10:00:01Z" }));
    store.apply(position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:01Z" }));

    store.apply(position({ vehicle_number: "05555", event_time: "2026-11-25T10:00:01Z" }));

    expect(store.trails().map((trail) => trail.key)).toEqual([
      "0055/00001",
      "0055/05555",
      "0055/09999",
    ]);
  });

  it("breaks at a move that implies 60.05 m/s", () => {
    const store = new VehicleStore();
    store.apply(position({ event_time: "2026-11-25T10:00:00Z", latitude: 60.1699 }));

    store.apply(position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.17044 }));

    expect(store.trails()).toEqual([]);
  });

  it("drops the join flags with the points that maxPoints trims", () => {
    const store = new VehicleStore({ trailSeconds: 3600, maxPoints: 3 });
    store.apply(position({ event_time: "2026-11-25T10:00:00Z" }));
    store.apply(position({ event_time: "2026-11-25T10:00:01Z" }));
    store.apply(position({ event_time: "2026-11-25T10:00:12Z" }));

    store.apply(position({ event_time: "2026-11-25T10:00:13Z" }));

    expect(store.trails().map((trail) => trail.eventSeconds)).toEqual([[12, 13]]);
  });

  it("still shows a vehicle whose report has an unparseable event time, without a trail", () => {
    const store = new VehicleStore();

    store.apply(position({ event_time: "not a time" }));

    expect(store.snapshot()).toEqual([position({ event_time: "not a time" })]);
    expect(store.trails()).toEqual([]);
    expect(store.newestEventSeconds()).toBeNull();
  });
});
