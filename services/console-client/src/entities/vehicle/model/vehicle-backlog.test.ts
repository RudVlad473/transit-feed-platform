import { afterEach, describe, expect, it, vi } from "vitest";

import { parseBacklog } from "./vehicle-backlog";

// 2026-11-25T10:00:00Z in epoch milliseconds; the later points are whole seconds after it.
const T0 = 1795600800000;

const vehicle = (vehicleNumber: string, points: readonly (readonly unknown[])[]): string =>
    JSON.stringify({
        operator_id: "0055",
        vehicle_number: vehicleNumber,
        mode: "bus",
        ingest_time_ms: T0 + 5000,
        points,
    });

const backlog = (...vehicles: string[]): string => `{"vehicles":[${vehicles.join(",")}],"halts":[]}`;

const halt = {
    operator_id: "0055",
    vehicle_number: "01216",
    mode: "bus",
    event_time: "2026-11-25T10:00:00Z",
    latitude: 60.1699,
    longitude: 24.9384,
};

const backlogOfHalts = (...halts: unknown[]): string => JSON.stringify({ vehicles: [], halts });

describe("parseBacklog", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("turns a point into a report with the key, mode and position and null for every other field", () => {
        const result = parseBacklog(backlog(vehicle("01216", [[T0, 60.1699, 24.9384]])));

        expect(result).toEqual({
            kind: "reports",
            reports: [
                {
                    operator_id: "0055",
                    vehicle_number: "01216",
                    mode: "bus",
                    route_id: null,
                    designation: null,
                    direction: null,
                    latitude: 60.1699,
                    longitude: 24.9384,
                    heading_degrees: null,
                    speed_ms: null,
                    delay_seconds: null,
                    event_time: "2026-11-25T10:00:00.000Z",
                    ingest_time: "2026-11-25T10:00:05.000Z",
                },
            ],
            halts: [],
        });
    });

    it("gives a report the Vehicle's newest Ingest time, not the point's Event time", () => {
        const frame = JSON.stringify({
            vehicles: [
                {
                    operator_id: "0055",
                    vehicle_number: "01216",
                    mode: "bus",
                    ingest_time_ms: 1796666405000,
                    points: [[1796666400000, 60.1699, 24.9384]],
                },
            ],
            halts: [],
        });

        const result = parseBacklog(frame);

        expect(result.kind === "reports" && result.reports.map((r) => [r.event_time, r.ingest_time])).toEqual([
            ["2026-12-07T18:00:00.000Z", "2026-12-07T18:00:05.000Z"],
        ]);
    });

    it("orders the reports of two vehicles by time, oldest first, whatever the vehicle order of the frame", () => {
        const result = parseBacklog(
            backlog(
                vehicle("B", [
                    [T0 + 1000, 60.2, 24.2],
                    [T0 + 3000, 60.2, 24.4],
                ]),
                vehicle("A", [
                    [T0, 60.1, 24.1],
                    [T0 + 2000, 60.1, 24.3],
                ]),
            ),
        );

        expect(result.kind === "reports" && result.reports.map((r) => [r.vehicle_number, r.event_time])).toEqual([
            ["A", "2026-11-25T10:00:00.000Z"],
            ["B", "2026-11-25T10:00:01.000Z"],
            ["A", "2026-11-25T10:00:02.000Z"],
            ["B", "2026-11-25T10:00:03.000Z"],
        ]);
    });

    it("skips a point that is not three finite numbers and keeps the others", () => {
        const result = parseBacklog(
            backlog(
                vehicle("01216", [
                    [T0, 60.1, 24.1],
                    [T0 + 1000, 60.2],
                    ["x", 60.3, 24.3],
                    [T0 + 2000, null, 24.4],
                    [T0 + 3000, 60.5, 24.5],
                ]),
            ),
        );

        expect(result.kind === "reports" && result.reports.map((r) => r.event_time)).toEqual([
            "2026-11-25T10:00:00.000Z",
            "2026-11-25T10:00:03.000Z",
        ]);
    });

    it("rejects text that is not valid JSON, saying so", () => {
        const result = parseBacklog("{not json");

        expect(result.kind).toBe("rejected");
        expect(result.kind === "rejected" && result.reason).toContain("not valid JSON");
    });

    it("rejects valid JSON that has no vehicles list, naming the missing list", () => {
        const result = parseBacklog("{}");

        expect(result.kind).toBe("rejected");
        expect(result.kind === "rejected" && result.reason).toContain("no vehicles list");
    });

    it.each([
        ["an array", "[]"],
        ["null", "null"],
        ["a number", "7"],
        ["an object whose vehicles is not an array", '{"vehicles":{}}'],
    ])("rejects a top level that is %s, naming the missing list", (_name, text) => {
        const result = parseBacklog(text);

        expect(result).toEqual({ kind: "rejected", reason: "no vehicles list" });
    });

    it.each([
        ["a number", "7"],
        ["null", "null"],
        ["an array", "[]"],
        ["a string", '"x"'],
    ])("skips a vehicle entry that is %s and keeps the others", (_name, entry) => {
        const result = parseBacklog(backlog(entry, vehicle("A", [[T0, 60.1, 24.1]])));

        expect(result.kind === "reports" && result.reports.map((r) => r.vehicle_number)).toEqual(["A"]);
    });

    it.each([
        ["operator_id missing", { operator_id: undefined }],
        ["operator_id a number", { operator_id: 55 }],
        ["vehicle_number missing", { vehicle_number: undefined }],
        ["vehicle_number a number", { vehicle_number: 1 }],
        ["mode missing", { mode: undefined }],
        ["mode null", { mode: null }],
        ["points missing", { points: undefined }],
        ["points an object", { points: {} }],
        ["ingest_time_ms missing", { ingest_time_ms: undefined }],
        ["ingest_time_ms a string", { ingest_time_ms: "1795600800000" }],
        ["ingest_time_ms past the range of a Date", { ingest_time_ms: 8.64e15 + 1 }],
    ])("skips a vehicle with %s", (_name, fault) => {
        const entry = {
            operator_id: "0055",
            vehicle_number: "A",
            mode: "bus",
            ingest_time_ms: T0,
            points: [[T0, 60.1, 24.1]],
            ...fault,
        };

        const result = parseBacklog(backlog(JSON.stringify(entry)));

        expect(result).toEqual({ kind: "reports", reports: [], halts: [] });
    });

    it("skips a point that is not an array and a point with four elements, keeping the valid one", () => {
        const result = parseBacklog(
            backlog(
                vehicle("A", [
                    { not: "an array" } as unknown as readonly unknown[],
                    [T0, 60.1, 24.1, 9],
                    [T0 + 1000, 60.2, 24.2],
                ]),
            ),
        );

        expect(result.kind === "reports" && result.reports.map((r) => r.event_time)).toEqual([
            "2026-11-25T10:00:01.000Z",
        ]);
    });

    it("keeps a time at the last instant a Date can hold and skips one millisecond past it", () => {
        const lastInstant = 8.64e15;

        const result = parseBacklog(
            backlog(
                vehicle("A", [
                    [lastInstant, 60.1, 24.1],
                    [lastInstant + 1, 60.2, 24.2],
                ]),
            ),
        );

        expect(result.kind === "reports" && result.reports.map((r) => r.event_time)).toEqual([
            "+275760-09-13T00:00:00.000Z",
        ]);
    });

    it.each([
        ["B before A in the frame", ["B", "A"]],
        ["A before B in the frame", ["A", "B"]],
    ])("orders two reports at the same time by vehicle key, %s", (_name, order) => {
        const result = parseBacklog(backlog(...order.map((number) => vehicle(number, [[T0, 60.1, 24.1]]))));

        expect(result.kind === "reports" && result.reports.map((r) => r.vehicle_number)).toEqual(["A", "B"]);
    });

    it("gives an empty list of reports for a frame with no vehicles", () => {
        const result = parseBacklog('{"vehicles":[],"halts":[]}');

        expect(result).toEqual({ kind: "reports", reports: [], halts: [] });
    });

    it("turns a halt of the frame into a halt event that began it", () => {
        const result = parseBacklog(backlogOfHalts(halt));

        expect(result.kind === "reports" && result.halts).toEqual([
            {
                operator_id: "0055",
                vehicle_number: "01216",
                mode: "bus",
                halted: true,
                event_time: "2026-11-25T10:00:00Z",
                latitude: 60.1699,
                longitude: 24.9384,
            },
        ]);
    });

    it("skips a listed halt that is not an object with a warning and keeps the others", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

        const result = parseBacklog(backlogOfHalts(null, halt));

        expect(result.kind === "reports" && result.halts.map((h) => h.vehicle_number)).toEqual(["01216"]);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it("turns an ended halt into its arrival and departure, listed before the running halts", () => {
        const ended = { ...halt, vehicle_number: "00901", end_time: "2026-11-25T10:00:30Z" };
        const frame = JSON.stringify({ vehicles: [], halts: [halt], ended_halts: [ended] });
        const stop = { operator_id: "0055", mode: "bus", latitude: 60.1699, longitude: 24.9384 };

        const result = parseBacklog(frame);

        expect(result.kind === "reports" && result.halts).toEqual([
            { ...stop, vehicle_number: "00901", halted: true, event_time: "2026-11-25T10:00:00Z" },
            { ...stop, vehicle_number: "00901", halted: false, event_time: "2026-11-25T10:00:30Z" },
            { ...stop, vehicle_number: "01216", halted: true, event_time: "2026-11-25T10:00:00Z" },
        ]);
    });

    it("orders the events of ended halts by time, whatever order the frame lists them in", () => {
        const later = { ...halt, event_time: "2026-11-25T10:00:40Z", end_time: "2026-11-25T10:00:50Z" };
        const earlier = { ...halt, event_time: "2026-11-25T10:00:00Z", end_time: "2026-11-25T10:00:30Z" };
        const frame = JSON.stringify({ vehicles: [], halts: [], ended_halts: [later, earlier] });

        const result = parseBacklog(frame);

        expect(result.kind === "reports" && result.halts.map((h) => h.event_time)).toEqual([
            "2026-11-25T10:00:00Z",
            "2026-11-25T10:00:30Z",
            "2026-11-25T10:00:40Z",
            "2026-11-25T10:00:50Z",
        ]);
    });

    it.each([
        ["without end_time", { end_time: undefined }],
        ["with an end_time that does not parse", { end_time: "not a time" }],
        ["with an end_time that is not text", { end_time: 3000 }],
        ["with an end_time no later than its event_time", { end_time: "2026-11-25T10:00:00Z" }],
        ["without event_time", { event_time: undefined }],
    ])("skips an ended halt %s with a warning and keeps the others", (_name, fault) => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const ended = { ...halt, end_time: "2026-11-25T10:00:30Z" };
        const faulty = { ...ended, vehicle_number: "B", ...fault };
        const frame = JSON.stringify({ vehicles: [], halts: [], ended_halts: [faulty, ended] });

        const result = parseBacklog(frame);

        expect(result.kind === "reports" && result.halts.map((h) => h.vehicle_number)).toEqual(["01216", "01216"]);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it.each([
        ["not an object", 7],
        ["without operator_id", { ...halt, operator_id: undefined }],
        ["without vehicle_number", { ...halt, vehicle_number: undefined }],
        ["without mode", { ...halt, mode: undefined }],
        ["without event_time", { ...halt, event_time: undefined }],
        ["with a null latitude", { ...halt, latitude: null }],
        ["with a text longitude", { ...halt, longitude: "24.9" }],
    ])("skips a halt %s with a warning and keeps the others", (_name, entry) => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

        const result = parseBacklog(backlogOfHalts(entry, { ...halt, vehicle_number: "A" }));

        expect(result.kind === "reports" && result.halts.map((h) => h.vehicle_number)).toEqual(["A"]);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it("rejects a frame that has no halts list, naming the missing list", () => {
        const result = parseBacklog('{"vehicles":[]}');

        expect(result).toEqual({ kind: "rejected", reason: "no halts list" });
    });
});
