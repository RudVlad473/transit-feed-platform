import { describe, expect, it } from "vitest";

import type { VehiclePositionEvent } from "@/shared/api";

import { selectNewestEventSeconds, selectSnapshot, selectTrails } from "./vehicle-state";
import { createVehicleStore } from "./vehicle-store";

const FIRST_EVENT_MS = Date.parse("2026-11-25T10:00:00Z");

/**
 * A report whose longitude moves 0.00001 degree (about 0.6 m) for each second of its event time, so reports at
 * different times are at different positions, as a moving vehicle's are; a case that needs a repeated or an
 * exact position passes `longitude`.
 */
const position = (overrides: Partial<VehiclePositionEvent> = {}): VehiclePositionEvent => {
    const eventTime = overrides.event_time ?? "2026-11-25T10:00:00Z";
    const seconds = (Date.parse(eventTime) - FIRST_EVENT_MS) / 1000;
    return {
        operator_id: "0055",
        vehicle_number: "01216",
        mode: "tram",
        latitude: 60.1699,
        longitude: Math.round((24.9384 + seconds * 0.00001) * 1e6) / 1e6,
        event_time: "2026-11-25T10:00:00Z",
        ingest_time: "2026-11-25T11:00:00Z",
        ...overrides,
    };
};

/** The Event time `seconds` after 10:00:00Z on the day the cases use. */
const eventTimeAtSecond = (seconds: number): string =>
    new Date(Date.parse("2026-11-25T10:00:00Z") + seconds * 1000).toISOString();

describe("VehicleStore", () => {
    it("is empty before any message", () => {
        expect(selectSnapshot(createVehicleStore().getState())).toEqual([]);
    });

    it("keeps one entry for the key operator_id/vehicle_number", () => {
        const store = createVehicleStore();

        store.getState().applyBatch([position()], 0);

        expect(selectSnapshot(store.getState())).toEqual([position()]);
    });

    it("replaces the entry of a vehicle when a newer message arrives", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ latitude: 60.1 })], 0);

        store.getState().applyBatch([position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" })], 0);

        expect(selectSnapshot(store.getState())).toEqual([
            position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" }),
        ]);
    });

    it("replaces the entry when the event time is equal, so the later arrival wins", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ latitude: 60.1 })], 0);

        store.getState().applyBatch([position({ latitude: 60.2 })], 0);

        expect(selectSnapshot(store.getState())).toEqual([position({ latitude: 60.2 })]);
    });

    it("keeps the newer entry when an older message arrives afterwards", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" })], 0);

        store.getState().applyBatch([position({ latitude: 60.1, event_time: "2026-11-25T10:00:00Z" })], 0);

        expect(selectSnapshot(store.getState())).toEqual([
            position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" }),
        ]);
    });

    it("gives two vehicles two entries ordered by key, whatever the arrival order", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ operator_id: "0055", vehicle_number: "01216" })], 0);
        store.getState().applyBatch([position({ operator_id: "0012", vehicle_number: "00431" })], 0);

        expect(selectSnapshot(store.getState()).map((p) => `${p.operator_id}/${p.vehicle_number}`)).toEqual([
            "0012/00431",
            "0055/01216",
        ]);
    });

    it("does not merge vehicles whose number is equal under different operators", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ operator_id: "0055", vehicle_number: "00001" })], 0);
        store.getState().applyBatch([position({ operator_id: "0012", vehicle_number: "00001" })], 0);

        expect(selectSnapshot(store.getState())).toHaveLength(2);
    });

    it("returns a snapshot that later messages do not change", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position()], 0);
        const before = selectSnapshot(store.getState());

        store.getState().applyBatch([position({ vehicle_number: "09999" })], 0);

        expect(before).toHaveLength(1);
        expect(selectSnapshot(store.getState())).toHaveLength(2);
    });
});

describe("VehicleStore eviction", () => {
    it("evicts a vehicle whose newest Ingest time is more than the window behind the newest of any vehicle", () => {
        const store = createVehicleStore({ trailSeconds: 120 });
        const reports = [
            position({
                vehicle_number: "00001",
                event_time: "2026-11-25T10:00:00Z",
                ingest_time: "2026-11-25T10:00:00Z",
            }),
            position({
                vehicle_number: "00001",
                event_time: "2026-11-25T10:00:01Z",
                ingest_time: "2026-11-25T10:00:00Z",
            }),
            position({
                vehicle_number: "00002",
                event_time: "2026-11-25T10:02:00Z",
                ingest_time: "2026-11-25T10:02:01Z",
            }),
            position({
                vehicle_number: "00002",
                event_time: "2026-11-25T10:02:01Z",
                ingest_time: "2026-11-25T10:02:01Z",
            }),
        ];

        store.getState().applyBatch(reports, 0);

        expect(selectSnapshot(store.getState()).map((p) => p.vehicle_number)).toEqual(["00002"]);
        expect(selectTrails(store.getState()).map((trail) => trail.key)).toEqual(["0055/00002"]);
    });

    it("keeps a vehicle whose newest Ingest time is exactly the window behind the newest", () => {
        const store = createVehicleStore({ trailSeconds: 120 });
        const reports = [
            position({
                vehicle_number: "00001",
                event_time: "2026-11-25T10:00:00Z",
                ingest_time: "2026-11-25T10:00:00Z",
            }),
            position({
                vehicle_number: "00002",
                event_time: "2026-11-25T10:02:00Z",
                ingest_time: "2026-11-25T10:02:00Z",
            }),
        ];

        store.getState().applyBatch(reports, 0);

        expect(selectSnapshot(store.getState()).map((p) => p.vehicle_number)).toEqual(["00001", "00002"]);
    });

    it("evicts nothing when no vehicle has reported since", () => {
        const store = createVehicleStore({ trailSeconds: 120 });

        store.getState().applyBatch([position({ ingest_time: "2026-11-25T10:00:00Z" })], 0);

        expect(selectSnapshot(store.getState()).map((p) => p.vehicle_number)).toEqual(["01216"]);
    });

    it("evicts a silent vehicle although another vehicle's Ingest time does not parse", () => {
        const store = createVehicleStore({ trailSeconds: 120 });
        const reports = [
            position({
                vehicle_number: "00001",
                event_time: "2026-11-25T10:00:00Z",
                ingest_time: "2026-11-25T10:00:00Z",
            }),
            position({ vehicle_number: "00003", event_time: "2026-11-25T10:00:00Z", ingest_time: "not a time" }),
            position({
                vehicle_number: "00002",
                event_time: "2026-11-25T10:02:01Z",
                ingest_time: "2026-11-25T10:02:01Z",
            }),
        ];

        store.getState().applyBatch(reports, 0);

        expect(selectSnapshot(store.getState()).map((p) => p.vehicle_number)).toEqual(["00002", "00003"]);
    });

    it("holds no arrival times before the first publish", () => {
        const store = createVehicleStore();

        expect(store.getState().live.arrivalsMs).toEqual([]);
    });

    it("publishes a snapshot with no arrival times when none are passed", () => {
        const store = createVehicleStore();

        store.getState().applyBatch([position()], 0);

        expect(store.getState().live.arrivalsMs).toEqual([]);
    });

    it("publishes the arrival times that are passed", () => {
        const store = createVehicleStore();

        store.getState().applyBatch([position()], 0, [1000, 1400]);

        expect(store.getState().live.arrivalsMs).toEqual([1000, 1400]);
    });
});

describe("VehicleStore trails", () => {
    it("has no trail before a vehicle has two positions", () => {
        const store = createVehicleStore();

        store.getState().applyBatch([position()], 0);

        expect(selectTrails(store.getState())).toEqual([]);
    });

    it("joins the positions of one vehicle into a path, counted in event seconds from the first report", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ longitude: 24.9384, latitude: 60.1699 })], 0);

        store
            .getState()
            .applyBatch([position({ longitude: 24.939, latitude: 60.17, event_time: "2026-11-25T10:00:05Z" })], 0);

        expect(selectTrails(store.getState())).toEqual([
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
        const store = createVehicleStore();
        store.getState().applyBatch([position({ vehicle_number: "00001" })], 0);
        store.getState().applyBatch([position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:20Z" })], 0);

        store.getState().applyBatch([position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:30Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([20, 30]);
    });

    it("leaves an older report out of the trail", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ longitude: 24.9384, event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ longitude: 24.9386, event_time: "2026-11-25T10:00:10Z" })], 0);

        store.getState().applyBatch([position({ longitude: 24.9385, event_time: "2026-11-25T10:00:05Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([0, 10]);
    });

    it("replaces the last point when a report has the same event time", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ longitude: 24.9384, event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ longitude: 24.9385, event_time: "2026-11-25T10:00:05Z" })], 0);

        store.getState().applyBatch([position({ longitude: 24.9386, event_time: "2026-11-25T10:00:05Z" })], 0);

        expect(selectTrails(store.getState())[0]?.path).toEqual([
            [24.9384, 60.1699],
            [24.9386, 60.1699],
        ]);
    });

    it("adds no point for a repeat of the last position within the repeat limit, so the head keeps moving", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ longitude: 24.9384, event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ longitude: 24.9384, event_time: "2026-11-25T10:00:01Z" })], 0);

        store.getState().applyBatch([position({ longitude: 24.9385, event_time: "2026-11-25T10:00:02Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([0, 2]);
    });

    it("keeps a repeat exactly the repeat limit after the last point out of the trail", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ longitude: 24.9384, event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ longitude: 24.9384, event_time: "2026-11-25T10:00:03Z" })], 0);

        store.getState().applyBatch([position({ longitude: 24.9385, event_time: "2026-11-25T10:00:04Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([0, 4]);
    });

    it("keeps a repeat past the repeat limit as the start of a hold", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ longitude: 24.9384, event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().applyBatch([position({ longitude: 24.9384, event_time: "2026-11-25T10:00:04Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([0, 4]);
    });

    it("moves the end of a hold to each later repeat, so the vehicle leaves when it moves", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ longitude: 24.9384, event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ longitude: 24.9384, event_time: "2026-11-25T10:00:04Z" })], 0);
        store.getState().applyBatch([position({ longitude: 24.9384, event_time: "2026-11-25T10:00:05Z" })], 0);
        store.getState().applyBatch([position({ longitude: 24.9384, event_time: "2026-11-25T10:00:06Z" })], 0);

        store.getState().applyBatch([position({ longitude: 24.9385, event_time: "2026-11-25T10:00:07Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([0, 6, 7]);
    });

    it("drops points older than the trail window behind the newest report", () => {
        // Reports are at most PROJECT_SETTINGS.trail.max_gap_seconds apart, so no break hides the window's effect.
        const store = createVehicleStore({ trailSeconds: 15, maxPoints: 100 });
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:10Z" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:20Z" })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:30Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([20, 30]);
    });

    it("keeps a point exactly the trail window behind the newest report", () => {
        const store = createVehicleStore({ trailSeconds: 10 });
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:10Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([0, 10]);
    });

    it("drops a point one second beyond the trail window behind the newest report", () => {
        const store = createVehicleStore({ trailSeconds: 10 });
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z" })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:11Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([1, 11]);
    });

    it("keeps 180 seconds of a trail reported once a second", () => {
        const store = createVehicleStore({ trailSeconds: 180, maxPoints: 300 });
        for (let second = 0; second < 180; second += 1) {
            store.getState().applyBatch([position({ event_time: eventTimeAtSecond(second) })], 0);
        }

        store.getState().applyBatch([position({ event_time: eventTimeAtSecond(180) })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toHaveLength(181);
        expect(selectTrails(store.getState())[0]?.eventSeconds[0]).toBe(0);
    });

    it("keeps at most the newest maxPoints points of a vehicle", () => {
        const store = createVehicleStore({ trailSeconds: 3600, maxPoints: 3 });
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:02Z" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:03Z" })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:04Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([2, 3, 4]);
    });

    it("keeps a separate trail per vehicle, ordered by key", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ vehicle_number: "09999", event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ vehicle_number: "09999", event_time: "2026-11-25T10:00:01Z" })], 0);
        store.getState().applyBatch([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().applyBatch([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:01Z" })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.key)).toEqual(["0055/00001", "0055/09999"]);
    });

    it("carries the mode of its vehicle on each trail", () => {
        const store = createVehicleStore();
        store
            .getState()
            .applyBatch([position({ vehicle_number: "09999", mode: "tram", event_time: "2026-11-25T10:00:00Z" })], 0);
        store
            .getState()
            .applyBatch([position({ vehicle_number: "09999", mode: "tram", event_time: "2026-11-25T10:00:01Z" })], 0);
        store
            .getState()
            .applyBatch([position({ vehicle_number: "00001", mode: "bus", event_time: "2026-11-25T10:00:00Z" })], 0);

        store
            .getState()
            .applyBatch([position({ vehicle_number: "00001", mode: "bus", event_time: "2026-11-25T10:00:01Z" })], 0);

        expect(selectTrails(store.getState()).map((trail) => [trail.key, trail.mode])).toEqual([
            ["0055/00001", "bus"],
            ["0055/09999", "tram"],
        ]);
    });

    it("returns trails that later messages do not change", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z" })], 0);
        const before = selectTrails(store.getState());

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:02Z" })], 0);

        expect(before[0]?.eventSeconds).toEqual([0, 1]);
        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([0, 1, 2]);
    });

    it("has no newest event time before any report", () => {
        expect(selectNewestEventSeconds(createVehicleStore().getState())).toBeNull();
    });

    it("reports the newest event time of any vehicle in seconds from the first report", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().applyBatch([position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:07Z" })], 0);

        expect(selectNewestEventSeconds(store.getState())).toBe(7);
    });

    it("keeps the newest event time when an older report arrives afterwards", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:07Z" })], 0);

        store.getState().applyBatch([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:03Z" })], 0);

        expect(selectNewestEventSeconds(store.getState())).toBe(7);
    });

    it("caps the Event time of a report at its Ingest time plus the allowed lead, so one fast clock does not move the playhead", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:05Z" })], 0);

        store.getState().applyBatch(
            [
                position({
                    vehicle_number: "00003",
                    event_time: "2026-11-25T10:10:00Z",
                    ingest_time: "2026-11-25T10:00:07Z",
                }),
            ],
            0,
        );

        expect(selectNewestEventSeconds(store.getState())).toBe(12);
    });

    it("caps the Event time of a first report that is ahead of its Ingest time, so it does not fix the timeline origin ahead of the others", () => {
        const store = createVehicleStore();
        store.getState().applyBatch(
            [
                position({
                    vehicle_number: "00001",
                    event_time: "2026-11-25T10:10:00Z",
                    ingest_time: "2026-11-25T10:00:01Z",
                }),
            ],
            0,
        );
        store.getState().applyBatch([position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:02Z" })], 0);

        store.getState().applyBatch([position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:07Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([-4, 1]);
    });

    it("does not let a report with an unparseable event time fix the timeline origin", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ vehicle_number: "00009", event_time: "not a time" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:05Z" })], 0);

        expect(selectTrails(store.getState())).toEqual([
            {
                key: "0055/01216",
                mode: "tram",
                path: [
                    [24.9384, 60.1699],
                    [24.93845, 60.1699],
                ],
                eventSeconds: [0, 5],
            },
        ]);
    });

    it("does not let a report with an unparseable event time move the newest event time", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ vehicle_number: "00009", event_time: "not a time" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:05Z" })], 0);

        expect(selectNewestEventSeconds(store.getState())).toBe(5);
    });

    it("starts a new trail at the report that arrives more than the allowed gap after the previous one", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:12Z" })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:13Z" })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.eventSeconds)).toEqual([
            [0, 1],
            [12, 13],
        ]);
    });

    it("joins reports exactly the allowed gap apart", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:10Z" })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.eventSeconds)).toEqual([[0, 10]]);
    });

    it("starts a new trail at a report whose move implies more than the allowed speed", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z", latitude: 60.1699 })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.1699 })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:02Z", latitude: 60.1799 })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:03Z", latitude: 60.1799 })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.eventSeconds)).toEqual([
            [0, 1],
            [2, 3],
        ]);
    });

    it("starts a new trail at a same-time replacement whose move implies more than the allowed speed", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z", latitude: 60.1699 })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.1699 })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.1799 })], 0);

        expect(selectTrails(store.getState())).toEqual([]);
    });

    it("joins a trail again when a same-time replacement comes back within the allowed speed", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z", latitude: 60.1699 })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.1799 })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.17 })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.eventSeconds)).toEqual([[0, 1]]);
    });

    it("joins a move that implies 58.9 m/s", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z", latitude: 60.1699 })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.17043 })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.eventSeconds)).toEqual([[0, 1]]);
    });

    it("joins a move that implies exactly 60 m/s", () => {
        const store = createVehicleStore();
        /*
         * 0.0016187778227438284 degrees times 111195 m per degree is exactly 180 m in double
         * arithmetic: 60 m/s over 3 s (checked with node on 2026-11-29).
         */
        store
            .getState()
            .applyBatch([position({ event_time: "2026-11-25T10:00:00Z", latitude: 0, longitude: 24.9384 })], 0);

        store
            .getState()
            .applyBatch(
                [position({ event_time: "2026-11-25T10:00:03Z", latitude: 0.0016187778227438284, longitude: 24.9384 })],
                0,
            );

        expect(selectTrails(store.getState()).map((trail) => trail.eventSeconds)).toEqual([[0, 3]]);
    });

    it("keeps only the path points inside the trail window", () => {
        const store = createVehicleStore({ trailSeconds: 15, maxPoints: 100 });
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z", longitude: 24.9384 })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:10Z", longitude: 24.9385 })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:20Z", longitude: 24.9386 })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:30Z", longitude: 24.9387 })], 0);

        expect(selectTrails(store.getState())[0]?.path).toEqual([
            [24.9386, 60.1699],
            [24.9387, 60.1699],
        ]);
    });

    it("gives each run of a broken trail its own path points", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z", longitude: 24.9384 })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z", longitude: 24.9385 })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:12Z", longitude: 24.9386 })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:13Z", longitude: 24.9387 })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.path)).toEqual([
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
        const store = createVehicleStore();
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z", longitude: 24.9384 })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:05Z", longitude: 24.9385 })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:10Z", longitude: 24.9386 })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:10Z", longitude: 24.9387 })], 0);

        expect(selectTrails(store.getState())[0]?.path).toEqual([
            [24.9384, 60.1699],
            [24.9385, 60.1699],
            [24.9387, 60.1699],
        ]);
    });

    it("orders the trails of three vehicles by key whatever their arrival order", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ vehicle_number: "09999", event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ vehicle_number: "05555", event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ vehicle_number: "09999", event_time: "2026-11-25T10:00:01Z" })], 0);
        store.getState().applyBatch([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:01Z" })], 0);

        store.getState().applyBatch([position({ vehicle_number: "05555", event_time: "2026-11-25T10:00:01Z" })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.key)).toEqual([
            "0055/00001",
            "0055/05555",
            "0055/09999",
        ]);
    });

    it("breaks at a move that implies 60.05 m/s", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z", latitude: 60.1699 })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.17044 })], 0);

        expect(selectTrails(store.getState())).toEqual([]);
    });

    it("drops the join flags with the points that maxPoints trims", () => {
        const store = createVehicleStore({ trailSeconds: 3600, maxPoints: 3 });
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:01Z" })], 0);
        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:12Z" })], 0);

        store.getState().applyBatch([position({ event_time: "2026-11-25T10:00:13Z" })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.eventSeconds)).toEqual([[12, 13]]);
    });

    it("takes a batch exactly as it takes the same reports one at a time", () => {
        const reports = [
            position({ vehicle_number: "00001", event_time: eventTimeAtSecond(0), latitude: 60.1 }),
            position({ vehicle_number: "00002", event_time: eventTimeAtSecond(0), latitude: 60.2 }),
            position({ vehicle_number: "00001", event_time: eventTimeAtSecond(2), latitude: 60.1001 }),
            position({ vehicle_number: "00001", event_time: eventTimeAtSecond(1), latitude: 60.1 }),
            position({ vehicle_number: "00002", event_time: eventTimeAtSecond(2), latitude: 60.2001 }),
            position({ vehicle_number: "00003", event_time: "not a time" }),
        ];
        const oneByOne = createVehicleStore();
        for (const report of reports) {
            oneByOne.getState().applyBatch([report], 0);
        }
        const batched = createVehicleStore();

        batched.getState().applyBatch(reports, 0);

        /*
         * The literals: the newest report of each vehicle (the late report of vehicle 1 ignored; vehicle 3, whose
         * time does not parse, still shown at its default position) and a trail of the two kept points of
         * each of the first two vehicles, none for the third.
         */
        expect(selectSnapshot(batched.getState()).map((r) => [r.vehicle_number, r.latitude])).toEqual([
            ["00001", 60.1001],
            ["00002", 60.2001],
            ["00003", 60.1699],
        ]);
        expect(selectTrails(batched.getState()).map((trail) => [trail.key, trail.eventSeconds])).toEqual([
            ["0055/00001", [0, 2]],
            ["0055/00002", [0, 2]],
        ]);
        expect(selectNewestEventSeconds(batched.getState())).toBe(2);
        // And the same as one at a time.
        expect(selectSnapshot(batched.getState())).toEqual(selectSnapshot(oneByOne.getState()));
        expect(selectTrails(batched.getState())).toEqual(selectTrails(oneByOne.getState()));
    });

    it("replaces the snapshot but not the vehicles or trails when every report of a batch is older than the one held", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position({ event_time: eventTimeAtSecond(5) })], 0);
        const before = store.getState();

        store.getState().applyBatch([position({ event_time: eventTimeAtSecond(1) })], 1000);

        expect(store.getState().latest).toBe(before.latest);
        expect(store.getState().points).toBe(before.points);
        expect(store.getState().live.takenAtMs).toBe(1000);
    });

    it("changes nothing when the batch is empty", () => {
        const store = createVehicleStore();
        store.getState().applyBatch([position()], 0);
        const before = store.getState();

        store.getState().applyBatch([], 1000);

        expect(store.getState()).toBe(before);
    });

    it("still shows a vehicle whose report has an unparseable event time, without a trail", () => {
        const store = createVehicleStore();

        store.getState().applyBatch([position({ event_time: "not a time" })], 0);

        expect(selectSnapshot(store.getState())).toEqual([position({ event_time: "not a time" })]);
        expect(selectTrails(store.getState())).toEqual([]);
        expect(selectNewestEventSeconds(store.getState())).toBeNull();
    });
});
