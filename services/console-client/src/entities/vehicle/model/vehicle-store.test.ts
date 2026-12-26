import { describe, expect, it } from "vitest";

import type { VehicleHaltEvent, VehiclePositionEvent } from "@/shared/api";

import {
    selectHaltRings,
    selectLastLiveBatch,
    selectNewestEventSeconds,
    selectNewestIngestMs,
    selectPastHaltRings,
    selectReceivedAtMs,
    selectSnapshotAtMs,
    selectTrails,
} from "./vehicle-selectors";
import { getVehicleKey, type VehicleState } from "./vehicle-state";
import { createVehicleStore } from "./vehicle-store";

/** The latest message of each vehicle held, sorted here because the store promises no order for them. */
const heldVehicles = (state: VehicleState): VehiclePositionEvent[] =>
    [...state.latest.values()].sort((a, b) => getVehicleKey(a).localeCompare(getVehicleKey(b)));

const FIRST_EVENT_MS = Date.parse("2026-11-25T10:00:00Z");

/**
 * A report whose position moves with its event time; pass `longitude` or `latitude` for an exact position.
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

const eventTimeAtSecond = (seconds: number): string =>
    new Date(Date.parse("2026-11-25T10:00:00Z") + seconds * 1000).toISOString();

describe("VehicleStore", () => {
    it("is empty before any message", () => {
        const store = createVehicleStore();

        const vehicles = heldVehicles(store.getState());

        expect(vehicles).toEqual([]);
    });

    it("keeps one entry for the key operator_id/vehicle_number", () => {
        const store = createVehicleStore();

        store.getState().receiveReports([position()], 0);

        expect(heldVehicles(store.getState())).toEqual([position()]);
    });

    it("replaces the entry of a vehicle when a newer message arrives", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ latitude: 60.1 })], 0);

        store.getState().receiveReports([position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" })], 0);

        expect(heldVehicles(store.getState())).toEqual([
            position({ latitude: 60.2, event_time: "2026-11-25T10:00:05Z" }),
        ]);
    });

    it("replaces the entry when the event time is equal, so the one received later wins", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ latitude: 60.1 })], 0);

        store.getState().receiveReports([position({ latitude: 60.2 })], 0);

        expect(heldVehicles(store.getState())).toEqual([position({ latitude: 60.2 })]);
    });

    it("gives two vehicles two entries under their own keys", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ operator_id: "0055", vehicle_number: "01216" })], 0);

        store.getState().receiveReports([position({ operator_id: "0012", vehicle_number: "00431" })], 0);

        expect(heldVehicles(store.getState()).map((p) => `${p.operator_id}/${p.vehicle_number}`)).toEqual([
            "0012/00431",
            "0055/01216",
        ]);
    });

    it("does not merge vehicles whose number is equal under different operators", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ operator_id: "0055", vehicle_number: "00001" })], 0);

        store.getState().receiveReports([position({ operator_id: "0012", vehicle_number: "00001" })], 0);

        expect(heldVehicles(store.getState())).toHaveLength(2);
    });

    it("leaves the vehicles of an earlier state unchanged by later messages", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position()], 0);
        const before = store.getState();

        store.getState().receiveReports([position({ vehicle_number: "09999" })], 0);

        expect(heldVehicles(before)).toHaveLength(1);
        expect(heldVehicles(store.getState())).toHaveLength(2);
    });
});

describe("VehicleStore eviction", () => {
    const reportAt = (vehicleNumber: string, eventTime: string, ingestTime: string): VehiclePositionEvent =>
        position({ vehicle_number: vehicleNumber, event_time: eventTime, ingest_time: ingestTime });

    it("keeps a vehicle whose newest Ingest time is exactly 30 s behind the newest of any vehicle", () => {
        const store = createVehicleStore();
        const reports = [
            reportAt("00001", "2026-12-07T18:00:00Z", "2026-12-07T18:00:00Z"),
            reportAt("00002", "2026-12-07T18:00:30Z", "2026-12-07T18:00:30Z"),
        ];

        store.getState().receiveReports(reports, 0);

        expect(heldVehicles(store.getState()).map((p) => p.vehicle_number)).toEqual(["00001", "00002"]);
    });

    it("evicts a vehicle with its trail and ring when its Ingest time is more than 30 s behind the newest", () => {
        const store = createVehicleStore();
        store.getState().receiveHalts([
            {
                operator_id: "0055",
                vehicle_number: "00001",
                mode: "tram",
                halted: true,
                event_time: "2026-12-07T18:00:00Z",
                latitude: 60.1699,
                longitude: 24.9384,
            },
        ]);
        store
            .getState()
            .receiveReports(
                [
                    reportAt("00001", "2026-12-07T17:59:59Z", "2026-12-07T18:00:00Z"),
                    reportAt("00001", "2026-12-07T18:00:00Z", "2026-12-07T18:00:00Z"),
                    reportAt("00002", "2026-12-07T17:59:59Z", "2026-12-07T18:00:00Z"),
                ],
                0,
            );

        store.getState().receiveReports([reportAt("00002", "2026-12-07T18:00:00Z", "2026-12-07T18:00:30.001Z")], 1000);

        expect(heldVehicles(store.getState()).map((p) => p.vehicle_number)).toEqual(["00002"]);
        expect(selectTrails(store.getState()).map((trail) => trail.key)).toEqual(["0055/00002"]);
        expect(selectHaltRings(store.getState())).toEqual([]);
    });

    it("evicts nothing by the browser clock, however long after its Ingest time a report is taken", () => {
        const store = createVehicleStore();
        const report = reportAt("00001", "2026-12-07T18:00:00Z", "2026-12-07T18:00:00Z");

        store.getState().receiveReports([report], Date.parse("2026-12-07T19:00:00Z"));

        expect(heldVehicles(store.getState()).map((p) => p.vehicle_number)).toEqual(["00001"]);
    });

    it("keeps 180 s of the trail of a vehicle that keeps reporting, past the 30 s age limit", () => {
        const store = createVehicleStore();
        const reports = Array.from({ length: 19 }, (_, step) =>
            reportAt("00001", eventTimeAtSecond(step * 10), eventTimeAtSecond(step * 10)),
        );

        store.getState().receiveReports(reports, 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toHaveLength(19);
        expect(selectTrails(store.getState())[0]?.eventSeconds[0]).toBe(0);
    });

    it("has no newest Ingest time before any report", () => {
        const store = createVehicleStore();

        expect(selectNewestIngestMs(store.getState())).toBeNull();
    });

    it("holds the newest Ingest time of the held reports, whatever order they were taken in", () => {
        const store = createVehicleStore();
        const reports = [
            reportAt("00001", "2026-12-07T18:00:00Z", "2026-12-07T18:00:30Z"),
            reportAt("00002", "2026-12-07T18:00:01Z", "2026-12-07T18:00:10Z"),
        ];

        store.getState().receiveReports(reports, 0);

        expect(selectNewestIngestMs(store.getState())).toBe(1796666430000);
    });

    it("holds no newest Ingest time when the only report's Ingest time does not parse", () => {
        const store = createVehicleStore();

        store.getState().receiveReports([position({ ingest_time: "not a time" })], 0);

        expect(selectNewestIngestMs(store.getState())).toBeNull();
    });

    it("holds no newest Ingest time after a backlog with no vehicles", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position()], 0);

        store.getState().receiveBacklog([], 1000);

        expect(selectNewestIngestMs(store.getState())).toBeNull();
    });

    it("evicts nothing when no vehicle has reported since", () => {
        const store = createVehicleStore();

        store.getState().receiveReports([position({ ingest_time: "2026-11-25T10:00:00Z" })], 0);

        expect(heldVehicles(store.getState()).map((p) => p.vehicle_number)).toEqual(["01216"]);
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

        store.getState().receiveReports(reports, 0);

        expect(heldVehicles(store.getState()).map((p) => p.vehicle_number)).toEqual(["00002", "00003"]);
    });

    it("holds no receipt times before the first batch", () => {
        const store = createVehicleStore();

        expect(selectReceivedAtMs(store.getState())).toEqual([]);
    });

    it("holds no receipt times for a batch passed none", () => {
        const store = createVehicleStore();

        store.getState().receiveReports([position()], 0);

        expect(selectReceivedAtMs(store.getState())).toEqual([]);
    });

    it("holds the receipt times that are passed", () => {
        const store = createVehicleStore();

        store.getState().receiveReports([position()], 0, [1000, 1400]);

        expect(selectReceivedAtMs(store.getState())).toEqual([1000, 1400]);
    });
});

describe("VehicleStore trails", () => {
    it("has no trail before a vehicle has two positions", () => {
        const store = createVehicleStore();

        store.getState().receiveReports([position()], 0);

        expect(selectTrails(store.getState())).toEqual([]);
    });

    it("joins the positions of one vehicle into a path, counted in event seconds from the first report", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ longitude: 24.9384, latitude: 60.1699 })], 0);

        store
            .getState()
            .receiveReports([position({ longitude: 24.939, latitude: 60.17, event_time: "2026-11-25T10:00:05Z" })], 0);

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
        store.getState().receiveReports([position({ vehicle_number: "00001" })], 0);
        store.getState().receiveReports([position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:20Z" })], 0);

        store.getState().receiveReports([position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:30Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([20, 30]);
    });

    it("drops points older than the trail window behind the newest report", () => {
        // Reports are at most PROJECT_SETTINGS.trail.max_gap_seconds apart, so no break hides the window's effect.
        const store = createVehicleStore({ trailSeconds: 15, maxPoints: 100 });
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:10Z" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:20Z" })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:30Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([20, 30]);
    });

    it("keeps a point exactly the trail window behind the newest report", () => {
        const store = createVehicleStore({ trailSeconds: 10 });
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:10Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([0, 10]);
    });

    it("drops a point one second beyond the trail window behind the newest report", () => {
        const store = createVehicleStore({ trailSeconds: 10 });
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:01Z" })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:11Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([1, 11]);
    });

    it("keeps 180 seconds of a trail reported once a second", () => {
        const store = createVehicleStore({ trailSeconds: 180, maxPoints: 300 });
        for (let second = 0; second < 180; second += 1) {
            store.getState().receiveReports([position({ event_time: eventTimeAtSecond(second) })], 0);
        }

        store.getState().receiveReports([position({ event_time: eventTimeAtSecond(180) })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toHaveLength(181);
        expect(selectTrails(store.getState())[0]?.eventSeconds[0]).toBe(0);
    });

    it("keeps at most the newest maxPoints points of a vehicle", () => {
        const store = createVehicleStore({ trailSeconds: 3600, maxPoints: 3 });
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:01Z" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:02Z" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:03Z" })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:04Z" })], 0);

        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([2, 3, 4]);
    });

    it("keeps a separate trail per vehicle, ordered by key", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ vehicle_number: "09999", event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().receiveReports([position({ vehicle_number: "09999", event_time: "2026-11-25T10:00:01Z" })], 0);
        store.getState().receiveReports([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().receiveReports([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:01Z" })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.key)).toEqual(["0055/00001", "0055/09999"]);
    });

    it("carries the mode of its vehicle on each trail", () => {
        const store = createVehicleStore();
        store
            .getState()
            .receiveReports(
                [position({ vehicle_number: "09999", mode: "tram", event_time: "2026-11-25T10:00:00Z" })],
                0,
            );
        store
            .getState()
            .receiveReports(
                [position({ vehicle_number: "09999", mode: "tram", event_time: "2026-11-25T10:00:01Z" })],
                0,
            );
        store
            .getState()
            .receiveReports(
                [position({ vehicle_number: "00001", mode: "bus", event_time: "2026-11-25T10:00:00Z" })],
                0,
            );

        store
            .getState()
            .receiveReports(
                [position({ vehicle_number: "00001", mode: "bus", event_time: "2026-11-25T10:00:01Z" })],
                0,
            );

        expect(selectTrails(store.getState()).map((trail) => [trail.key, trail.mode])).toEqual([
            ["0055/00001", "bus"],
            ["0055/09999", "tram"],
        ]);
    });

    it("returns trails that later messages do not change", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:01Z" })], 0);
        const before = selectTrails(store.getState());

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:02Z" })], 0);

        expect(before[0]?.eventSeconds).toEqual([0, 1]);
        expect(selectTrails(store.getState())[0]?.eventSeconds).toEqual([0, 1, 2]);
    });

    it("has no newest event time before any report", () => {
        const store = createVehicleStore();

        const newestEventSeconds = selectNewestEventSeconds(store.getState());

        expect(newestEventSeconds).toBeNull();
    });

    it("reports the newest event time of any vehicle in seconds from the first report", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().receiveReports([position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:07Z" })], 0);

        expect(selectNewestEventSeconds(store.getState())).toBe(7);
    });

    it("keeps the newest event time when an older report arrives afterwards", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().receiveReports([position({ vehicle_number: "00002", event_time: "2026-11-25T10:00:07Z" })], 0);

        store.getState().receiveReports([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:03Z" })], 0);

        expect(selectNewestEventSeconds(store.getState())).toBe(7);
    });

    it("does not let a report with an unparseable event time fix the timeline origin", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ vehicle_number: "00009", event_time: "not a time" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:05Z" })], 0);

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
        store.getState().receiveReports([position({ vehicle_number: "00009", event_time: "not a time" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:05Z" })], 0);

        expect(selectNewestEventSeconds(store.getState())).toBe(5);
    });

    it("starts a new trail at the report that arrives more than the allowed gap after the previous one", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:01Z" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:12Z" })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:13Z" })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.eventSeconds)).toEqual([
            [0, 1],
            [12, 13],
        ]);
    });

    it("joins two reports one second and 0.01 degree of latitude apart into one trail", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z", latitude: 60.1699 })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:01Z", latitude: 60.1799 })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.eventSeconds)).toEqual([[0, 1]]);
    });

    it("keeps both points of two reports at the same position one second apart", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z", longitude: 24.9384 })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:01Z", longitude: 24.9384 })], 0);

        expect(selectTrails(store.getState())).toEqual([
            {
                key: "0055/01216",
                mode: "tram",
                path: [
                    [24.9384, 60.1699],
                    [24.9384, 60.1699],
                ],
                eventSeconds: [0, 1],
            },
        ]);
    });

    it("places a report whose Event time is a minute after its Ingest time at its Event time", () => {
        const store = createVehicleStore();
        store.getState().receiveReports(
            [
                position({
                    vehicle_number: "00001",
                    event_time: "2026-11-25T10:00:00Z",
                    ingest_time: "2026-11-25T10:00:00Z",
                }),
            ],
            0,
        );

        store.getState().receiveReports(
            [
                position({
                    vehicle_number: "00002",
                    event_time: "2026-11-25T10:01:00Z",
                    ingest_time: "2026-11-25T10:00:00Z",
                }),
            ],
            0,
        );

        expect(selectNewestEventSeconds(store.getState())).toBe(60);
    });

    it("joins reports exactly the allowed gap apart", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z" })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:10Z" })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.eventSeconds)).toEqual([[0, 10]]);
    });

    it.each([
        {
            name: "the same time as",
            seconds: [0, 1, 1, 2],
            runs: [
                [0, 1],
                [1, 2],
            ],
        },
        {
            name: "an older time than",
            seconds: [5, 6, 3, 4],
            runs: [
                [0, 1],
                [-2, -1],
            ],
        },
    ])("breaks the trail at a report with $name the previous one", ({ seconds, runs }) => {
        const store = createVehicleStore();
        const reports = seconds.map((second) => position({ event_time: eventTimeAtSecond(second) }));

        store.getState().receiveReports(reports, 0);

        expect(selectTrails(store.getState()).map((trail) => trail.eventSeconds)).toEqual(runs);
    });

    it("keeps only the path points inside the trail window", () => {
        const store = createVehicleStore({ trailSeconds: 15, maxPoints: 100 });
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z", longitude: 24.9384 })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:10Z", longitude: 24.9385 })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:20Z", longitude: 24.9386 })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:30Z", longitude: 24.9387 })], 0);

        expect(selectTrails(store.getState())[0]?.path).toEqual([
            [24.9386, 60.1699],
            [24.9387, 60.1699],
        ]);
    });

    it("gives each run of a broken trail its own path points", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z", longitude: 24.9384 })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:01Z", longitude: 24.9385 })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:12Z", longitude: 24.9386 })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:13Z", longitude: 24.9387 })], 0);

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

    it("orders the trails of three vehicles by key whatever order they are received in", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ vehicle_number: "09999", event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().receiveReports([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().receiveReports([position({ vehicle_number: "05555", event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().receiveReports([position({ vehicle_number: "09999", event_time: "2026-11-25T10:00:01Z" })], 0);
        store.getState().receiveReports([position({ vehicle_number: "00001", event_time: "2026-11-25T10:00:01Z" })], 0);

        store.getState().receiveReports([position({ vehicle_number: "05555", event_time: "2026-11-25T10:00:01Z" })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.key)).toEqual([
            "0055/00001",
            "0055/05555",
            "0055/09999",
        ]);
    });

    it("drops the join flags with the points that maxPoints trims", () => {
        const store = createVehicleStore({ trailSeconds: 3600, maxPoints: 3 });
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:00Z" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:01Z" })], 0);
        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:12Z" })], 0);

        store.getState().receiveReports([position({ event_time: "2026-11-25T10:00:13Z" })], 0);

        expect(selectTrails(store.getState()).map((trail) => trail.eventSeconds)).toEqual([[12, 13]]);
    });

    it("takes a batch exactly as it takes the same reports one at a time", () => {
        const reports = [
            position({ vehicle_number: "00001", event_time: eventTimeAtSecond(0), latitude: 60.1 }),
            position({ vehicle_number: "00002", event_time: eventTimeAtSecond(0), latitude: 60.2 }),
            position({ vehicle_number: "00001", event_time: eventTimeAtSecond(1), latitude: 60.1 }),
            position({ vehicle_number: "00001", event_time: eventTimeAtSecond(2), latitude: 60.1001 }),
            position({ vehicle_number: "00002", event_time: eventTimeAtSecond(2), latitude: 60.2001 }),
            position({ vehicle_number: "00003", event_time: "not a time" }),
        ];
        const oneByOne = createVehicleStore();
        for (const report of reports) {
            oneByOne.getState().receiveReports([report], 0);
        }
        const batched = createVehicleStore();

        batched.getState().receiveReports(reports, 0);

        expect(heldVehicles(batched.getState()).map((r) => [r.vehicle_number, r.latitude])).toEqual([
            ["00001", 60.1001],
            ["00002", 60.2001],
            ["00003", 60.1699],
        ]);
        expect(selectTrails(batched.getState()).map((trail) => [trail.key, trail.eventSeconds])).toEqual([
            ["0055/00001", [0, 1, 2]],
            ["0055/00002", [0, 2]],
        ]);
        expect(selectNewestEventSeconds(batched.getState())).toBe(2);
        expect(heldVehicles(batched.getState())).toEqual(heldVehicles(oneByOne.getState()));
        expect(selectTrails(batched.getState())).toEqual(selectTrails(oneByOne.getState()));
    });

    it("changes nothing when the batch is empty", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position()], 0);
        const before = store.getState();

        store.getState().receiveReports([], 1000);

        expect(store.getState()).toBe(before);
    });

    it("still shows a vehicle whose report has an unparseable event time, without a trail", () => {
        const store = createVehicleStore();

        store.getState().receiveReports([position({ event_time: "not a time" })], 0);

        expect(heldVehicles(store.getState())).toEqual([position({ event_time: "not a time" })]);
        expect(selectTrails(store.getState())).toEqual([]);
        expect(selectNewestEventSeconds(store.getState())).toBeNull();
    });
});

describe("VehicleStore receiveBacklog", () => {
    const atSecond = (second: number, longitude: number): VehiclePositionEvent =>
        position({ event_time: eventTimeAtSecond(second), longitude });

    it("holds exactly the points of a second backlog of older points after a backlog and live reports", () => {
        const store = createVehicleStore();
        store.getState().receiveBacklog([atSecond(0, 24.9384), atSecond(1, 24.9385), atSecond(2, 24.9386)], 1000);
        store.getState().receiveReports([atSecond(3, 24.9387)], 2000);

        store.getState().receiveBacklog([atSecond(1, 24.9385), atSecond(2, 24.9386)], 3000);

        expect(selectTrails(store.getState())).toEqual([
            {
                key: "0055/01216",
                mode: "tram",
                path: [
                    [24.9385, 60.1699],
                    [24.9386, 60.1699],
                ],
                eventSeconds: [1, 2],
            },
        ]);
    });

    it("keeps the timeline origin, so a second backlog five minutes later is at 300 seconds, not 0", () => {
        const store = createVehicleStore();
        store.getState().receiveBacklog([atSecond(0, 24.9384)], 1000);

        store.getState().receiveBacklog([atSecond(300, 24.9385)], 2000);

        expect(selectNewestEventSeconds(store.getState())).toBe(300);
    });

    it("leaves no vehicle and no trail when the second backlog has no vehicles", () => {
        const store = createVehicleStore();
        store.getState().receiveBacklog([atSecond(0, 24.9384), atSecond(1, 24.9385)], 1000);

        store.getState().receiveBacklog([], 2000);

        expect(heldVehicles(store.getState())).toEqual([]);
        expect(selectTrails(store.getState())).toEqual([]);
        expect(selectSnapshotAtMs(store.getState())).toBe(2000);
    });

    it("holds no receipt times after a backlog and evicts the silent vehicles", () => {
        const store = createVehicleStore({ trailSeconds: 120 });
        store.getState().receiveReports([position()], 0, [1000]);

        store.getState().receiveBacklog(
            [
                position({
                    vehicle_number: "00001",
                    event_time: "2026-11-25T10:00:00Z",
                    ingest_time: "2026-11-25T10:00:00Z",
                }),
                position({
                    vehicle_number: "00002",
                    event_time: "2026-11-25T10:02:01Z",
                    ingest_time: "2026-11-25T10:02:01Z",
                }),
            ],
            5000,
        );

        expect(heldVehicles(store.getState()).map((v) => v.vehicle_number)).toEqual(["00002"]);
        expect(selectReceivedAtMs(store.getState())).toEqual([]);
    });
});

describe("VehicleStore halts", () => {
    const arrival = (vehicleNumber = "01216"): VehicleHaltEvent => ({
        operator_id: "0055",
        vehicle_number: vehicleNumber,
        mode: "tram",
        halted: true,
        event_time: "2026-11-25T10:00:00Z",
        latitude: 60.1699,
        longitude: 24.9384,
    });

    const OPEN_RING = {
        key: "0055/01216",
        mode: "tram",
        position: [24.9384, 60.1699],
        startSeconds: 0,
        endSeconds: 1e9,
    };

    it("draws no ring for a halt of a Vehicle that has sent no report", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position({ vehicle_number: "09999" })], 0);

        store.getState().receiveHalts([arrival()]);

        expect(selectHaltRings(store.getState())).toEqual([]);
    });

    it("draws the ring of a halt it kept when the Vehicle's first report arrives", () => {
        const store = createVehicleStore();
        store.getState().receiveHalts([arrival()]);

        store.getState().receiveReports([position()], 0);

        expect(selectHaltRings(store.getState())).toEqual([OPEN_RING]);
    });

    it("draws the ring when the arrival follows the Vehicle's report, without moving the snapshot", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position()], 1000);

        store.getState().receiveHalts([arrival()]);

        expect(selectHaltRings(store.getState())).toEqual([OPEN_RING]);
        expect(selectSnapshotAtMs(store.getState())).toBe(1000);
    });

    it("ends the ring at the time of a report 25 m from the ars position", () => {
        const store = createVehicleStore();
        store.getState().receiveHalts([arrival()]);
        store.getState().receiveReports([position()], 0);

        store
            .getState()
            .receiveReports(
                [position({ event_time: "2026-11-25T10:00:12Z", latitude: 60.17012483025316, longitude: 24.9384 })],
                1000,
            );

        expect(selectHaltRings(store.getState())).toEqual([{ ...OPEN_RING, endSeconds: 12 }]);
    });

    it("draws the ring of a halt in the backlog with that Vehicle's points", () => {
        const store = createVehicleStore();

        store.getState().receiveBacklog([position()], 0, [arrival()]);

        expect(selectHaltRings(store.getState())).toEqual([OPEN_RING]);
    });

    it("ends a halt of the backlog by the backlog's own points", () => {
        const store = createVehicleStore();

        store
            .getState()
            .receiveBacklog(
                [
                    position(),
                    position({ event_time: "2026-11-25T10:00:12Z", latitude: 60.17012483025316, longitude: 24.9384 }),
                ],
                0,
                [arrival()],
            );

        expect(selectHaltRings(store.getState())).toEqual([{ ...OPEN_RING, endSeconds: 12 }]);
    });

    it("clears every halt for a backlog with no halts", () => {
        const store = createVehicleStore();
        store.getState().receiveBacklog([position()], 0, [arrival()]);

        store.getState().receiveBacklog([position()], 1000, []);

        expect(selectHaltRings(store.getState())).toEqual([]);
    });

    it("drops the halt of a Vehicle that the silence rule evicts", () => {
        const store = createVehicleStore({ trailSeconds: 120 });
        store.getState().receiveHalts([arrival()]);
        store.getState().receiveReports([position({ ingest_time: "2026-11-25T10:00:00Z" })], 0);
        store
            .getState()
            .receiveReports([position({ vehicle_number: "09999", ingest_time: "2026-11-25T10:02:01Z" })], 1000);

        store.getState().receiveReports([position({ ingest_time: "2026-11-25T10:02:02Z", longitude: 24.9384 })], 2000);

        expect(selectHaltRings(store.getState())).toEqual([]);
    });

    it("keeps the halt of a Vehicle with no report while another Vehicle is evicted", () => {
        const store = createVehicleStore({ trailSeconds: 120 });
        store.getState().receiveHalts([arrival()]);
        store
            .getState()
            .receiveReports([position({ vehicle_number: "00001", ingest_time: "2026-11-25T10:00:00Z" })], 0);
        store
            .getState()
            .receiveReports([position({ vehicle_number: "09999", ingest_time: "2026-11-25T10:02:01Z" })], 1000);

        store.getState().receiveReports([position({ ingest_time: "2026-11-25T10:02:02Z" })], 2000);

        expect(selectHaltRings(store.getState())).toEqual([OPEN_RING]);
    });
});

describe("VehicleStore past halt rings", () => {
    const stopEvent = (halted: boolean, second: number): VehicleHaltEvent => ({
        operator_id: "0055",
        vehicle_number: "01216",
        mode: "tram",
        halted,
        event_time: eventTimeAtSecond(second),
        latitude: 60.1699,
        longitude: 24.9384,
    });

    // Two points 8 s apart, under 1 m from each other: a drawn trail that stays at the halt.
    const TRAIL = [position(), position({ event_time: eventTimeAtSecond(8), longitude: 24.93841 })];

    const PAST_RING = {
        key: "0055/01216",
        mode: "tram",
        position: [24.9384, 60.1699],
        startSeconds: 0,
        endSeconds: 6,
    };

    it("draws a past ring for a halt that ended on a drawn trail", () => {
        const store = createVehicleStore();
        store.getState().receiveReports(TRAIL, 0);

        store.getState().receiveHalts([stopEvent(true, 0), stopEvent(false, 6)]);

        expect(selectPastHaltRings(store.getState())).toEqual([PAST_RING]);
    });

    it("draws no past ring for a Vehicle with a single point", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position()], 0);

        store.getState().receiveHalts([stopEvent(true, 0), stopEvent(false, 6)]);

        expect(selectPastHaltRings(store.getState())).toEqual([]);
    });

    it("takes the past rings of a silent Vehicle with it", () => {
        const store = createVehicleStore({ trailSeconds: 120 });
        store.getState().receiveHalts([stopEvent(true, 0), stopEvent(false, 6)]);
        store.getState().receiveReports(
            TRAIL.map((report) => ({ ...report, ingest_time: "2026-11-25T10:00:00Z" })),
            0,
        );

        store
            .getState()
            .receiveReports([position({ vehicle_number: "09999", ingest_time: "2026-11-25T10:02:01Z" })], 1000);

        expect(selectPastHaltRings(store.getState())).toEqual([]);
    });

    it("lets go of an ended halt that has left the trail, and keeps the Vehicle's newest one", () => {
        const store = createVehicleStore();
        store
            .getState()
            .receiveHalts([stopEvent(true, 0), stopEvent(false, 25), stopEvent(true, 40), stopEvent(false, 60)]);
        store.getState().receiveReports([position()], 0);

        store.getState().receiveReports([position({ event_time: eventTimeAtSecond(230) })], 1000);

        expect(store.getState().halts.get("0055/01216")).toHaveLength(1);
    });

    it("keeps the very array of past rings for a halt batch that changes nothing", () => {
        const store = createVehicleStore();
        store.getState().receiveReports(TRAIL, 0);
        store.getState().receiveHalts([stopEvent(true, 0), stopEvent(false, 6)]);
        const before = selectPastHaltRings(store.getState());
        expect(before).toHaveLength(1);

        store.getState().receiveHalts([stopEvent(true, 0)]);

        expect(selectPastHaltRings(store.getState())).toBe(before);
    });
});

describe("VehicleStore last live batch", () => {
    const report = position({ event_time: "2026-11-25T10:00:07Z", ingest_time: "2026-11-25T10:00:08Z" });

    it("holds the batch's reports in timeline seconds and epoch milliseconds after live reports", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([position()], 0);

        store.getState().receiveReports([report], 1000);

        expect(selectLastLiveBatch(store.getState())).toEqual([
            { eventSeconds: 7, eventMs: 1_795_600_807_000, ingestMs: 1_795_600_808_000 },
        ]);
    });

    it("leaves out a report whose Event time or Ingest time does not parse", () => {
        const store = createVehicleStore();

        store
            .getState()
            .receiveReports([position({ event_time: "not a time" }), position({ ingest_time: "not a time" })], 0);

        expect(selectLastLiveBatch(store.getState())).toEqual([]);
    });

    it("is empty after a backlog, whose reports are history", () => {
        const store = createVehicleStore();
        store.getState().receiveReports([report], 0);

        store.getState().receiveBacklog([report], 1000);

        expect(selectLastLiveBatch(store.getState())).toEqual([]);
    });
});
