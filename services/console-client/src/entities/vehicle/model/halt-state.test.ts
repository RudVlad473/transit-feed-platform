import { describe, expect, it } from "vitest";

import type { VehicleHaltEvent, VehiclePositionEvent } from "@/shared/api";

import { applyHaltEvents, applyPositionsToHalts, createHaltRings, type Halt } from "./halt-state";

const FIRST_EVENT_MS = Date.parse("2026-12-07T18:00:00Z");
const NO_HALTS: ReadonlyMap<string, Halt> = new Map();

const arrival = (overrides: Partial<VehicleHaltEvent> = {}): VehicleHaltEvent => ({
    operator_id: "0055",
    vehicle_number: "01216",
    mode: "tram",
    halted: true,
    event_time: "2026-12-07T18:00:00Z",
    latitude: 60.17,
    longitude: 24.94,
    ...overrides,
});

const departure = (eventTime: string): VehicleHaltEvent => arrival({ halted: false, event_time: eventTime });

const report = (eventTime: string, latitude: number, longitude = 24.94): VehiclePositionEvent => ({
    operator_id: "0055",
    vehicle_number: "01216",
    mode: "tram",
    latitude,
    longitude,
    event_time: eventTime,
    ingest_time: eventTime,
});

// 15 m and 25 m north of 60.17: 60.17 plus the metres over 111195, the metres in a degree of latitude.
const NORTH_15_METRES = 60.1701348981519;
const NORTH_25_METRES = 60.17022483025316;

const ringsOf = (halts: ReadonlyMap<string, Halt>, newestSeconds = 30) =>
    createHaltRings(halts, FIRST_EVENT_MS, newestSeconds, 180);

const OPEN_RING = {
    key: "0055/01216",
    mode: "tram",
    position: [24.94, 60.17],
    startSeconds: 0,
    endSeconds: 1e9,
};

describe("applyHaltEvents", () => {
    it("gives an open ring at the ars position for an arrival", () => {
        const halts = applyHaltEvents(NO_HALTS, [arrival()]);

        expect(ringsOf(halts)).toEqual([OPEN_RING]);
    });

    it("ends the ring at the departure's time for a departure", () => {
        const halted = applyHaltEvents(NO_HALTS, [arrival()]);

        const halts = applyHaltEvents(halted, [departure("2026-12-07T18:00:25Z")]);

        expect(ringsOf(halts)).toEqual([{ ...OPEN_RING, endSeconds: 25 }]);
    });

    it("leaves the ring ended when the older arrival is delivered again after the departure", () => {
        const ended = applyHaltEvents(NO_HALTS, [arrival(), departure("2026-12-07T18:00:25Z")]);

        const halts = applyHaltEvents(ended, [arrival()]);

        expect(ringsOf(halts)).toEqual([{ ...OPEN_RING, endSeconds: 25 }]);
    });

    it("changes nothing for a duplicate of the held arrival", () => {
        const halted = applyHaltEvents(NO_HALTS, [arrival()]);

        const halts = applyHaltEvents(halted, [arrival()]);

        expect(ringsOf(halts)).toEqual([OPEN_RING]);
    });

    it("gives no ring for an arrival that is older than a departure delivered before it", () => {
        const departed = applyHaltEvents(NO_HALTS, [departure("2026-12-07T18:00:25Z")]);

        const halts = applyHaltEvents(departed, [arrival()]);

        expect(ringsOf(halts)).toEqual([]);
    });

    it("starts a new open ring for an arrival newer than the departure", () => {
        const ended = applyHaltEvents(NO_HALTS, [arrival(), departure("2026-12-07T18:00:25Z")]);

        const halts = applyHaltEvents(ended, [arrival({ event_time: "2026-12-07T18:00:28Z" })]);

        expect(ringsOf(halts)).toEqual([{ ...OPEN_RING, startSeconds: 28 }]);
    });

    it.each([
        ["an event time that does not parse", arrival({ event_time: "not a time" })],
        ["no latitude", arrival({ event_time: "2026-12-07T18:00:05Z", latitude: null })],
        ["no longitude", arrival({ event_time: "2026-12-07T18:00:05Z", longitude: null })],
    ])("keeps the held ring when an arrival has %s", (_name, event) => {
        const halted = applyHaltEvents(NO_HALTS, [arrival()]);

        const halts = applyHaltEvents(halted, [event]);

        expect(ringsOf(halts)).toEqual([OPEN_RING]);
    });
});

describe("applyPositionsToHalts", () => {
    const halted = applyHaltEvents(NO_HALTS, [arrival()]);

    it("leaves the ring open for a report 15 m from the ars position", () => {
        const halts = applyPositionsToHalts(halted, [report("2026-12-07T18:00:10Z", NORTH_15_METRES)], 20);

        expect(ringsOf(halts)).toEqual([OPEN_RING]);
    });

    it("measures a move to the east by the length of a degree of longitude at that latitude", () => {
        // 0.0003 degrees of longitude at 60.17 north is 17 m; the same step in latitude would be 33 m.
        const halts = applyPositionsToHalts(halted, [report("2026-12-07T18:00:10Z", 60.17, 24.9403)], 20);

        expect(ringsOf(halts)).toEqual([OPEN_RING]);
    });

    it("ends the ring at the time of the first report more than 20 m from the ars position", () => {
        const reports = [
            report("2026-12-07T18:00:12Z", NORTH_25_METRES),
            report("2026-12-07T18:00:14Z", NORTH_25_METRES),
        ];

        const halts = applyPositionsToHalts(halted, reports, 20);

        expect(ringsOf(halts)).toEqual([{ ...OPEN_RING, endSeconds: 12 }]);
    });

    it("leaves the ring open for a far report with an event time before the ars", () => {
        const halts = applyPositionsToHalts(halted, [report("2026-12-07T17:59:58Z", NORTH_25_METRES)], 20);

        expect(ringsOf(halts)).toEqual([OPEN_RING]);
    });

    it("leaves the ring open for a far report with the event time of the ars", () => {
        const halts = applyPositionsToHalts(halted, [report("2026-12-07T18:00:00Z", NORTH_25_METRES)], 20);

        expect(ringsOf(halts)).toEqual([OPEN_RING]);
    });

    it("ends the ring for a report 20.2 m east of the ars position", () => {
        // 20.2 m of longitude at 60.17 north is 0.0003652 degrees.
        const halts = applyPositionsToHalts(halted, [report("2026-12-07T18:00:12Z", 60.17, 24.9403652)], 20);

        expect(ringsOf(halts)).toEqual([{ ...OPEN_RING, endSeconds: 12 }]);
    });

    it("keeps the end of the move when the arrival is delivered again after it", () => {
        const moved = applyPositionsToHalts(halted, [report("2026-12-07T18:00:12Z", NORTH_25_METRES)], 20);

        const halts = applyHaltEvents(moved, [arrival()]);

        expect(ringsOf(halts)).toEqual([{ ...OPEN_RING, endSeconds: 12 }]);
    });

    it("leaves the ring open for a far report of another Vehicle", () => {
        const other = { ...report("2026-12-07T18:00:12Z", NORTH_25_METRES), vehicle_number: "09999" };

        const halts = applyPositionsToHalts(halted, [other], 20);

        expect(ringsOf(halts)).toEqual([OPEN_RING]);
    });

    it("keeps the end of the move when the departure follows it", () => {
        const moved = applyPositionsToHalts(halted, [report("2026-12-07T18:00:12Z", NORTH_25_METRES)], 20);

        const halts = applyHaltEvents(moved, [departure("2026-12-07T18:00:25Z")]);

        expect(ringsOf(halts)).toEqual([{ ...OPEN_RING, endSeconds: 12 }]);
    });

    it("moves the end back to the move when the departure was applied first", () => {
        const departed = applyHaltEvents(halted, [departure("2026-12-07T18:00:25Z")]);

        const halts = applyPositionsToHalts(departed, [report("2026-12-07T18:00:12Z", NORTH_25_METRES)], 20);

        expect(ringsOf(halts)).toEqual([{ ...OPEN_RING, endSeconds: 12 }]);
    });
});

describe("createHaltRings", () => {
    const ended = applyHaltEvents(NO_HALTS, [arrival(), departure("2026-12-07T18:00:25Z")]);

    it("keeps an ended ring whose end is trail.seconds behind the newest event", () => {
        const rings = createHaltRings(ended, FIRST_EVENT_MS, 205, 180);

        expect(rings).toEqual([{ ...OPEN_RING, endSeconds: 25 }]);
    });

    it("prunes an ended ring whose end is more than trail.seconds behind the newest event", () => {
        const rings = createHaltRings(ended, FIRST_EVENT_MS, 206, 180);

        expect(rings).toEqual([]);
    });

    it("keeps an open ring that started more than trail.seconds ago", () => {
        const halted = applyHaltEvents(NO_HALTS, [arrival()]);

        const rings = createHaltRings(halted, FIRST_EVENT_MS, 240, 180);

        expect(rings).toEqual([OPEN_RING]);
    });

    it("gives no rings before the trails' timeline has an origin", () => {
        const rings = createHaltRings(ended, null, null, 180);

        expect(rings).toEqual([]);
    });
});
