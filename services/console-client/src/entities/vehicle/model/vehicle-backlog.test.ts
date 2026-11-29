import { describe, expect, it } from "vitest";

import { parseBacklog } from "./vehicle-backlog";

// 2026-11-25T10:00:00Z in epoch milliseconds; the later points are whole seconds after it.
const T0 = 1795600800000;

const vehicle = (vehicleNumber: string, points: readonly (readonly unknown[])[]): string =>
    JSON.stringify({ operator_id: "0055", vehicle_number: vehicleNumber, mode: "bus", points });

const backlog = (...vehicles: string[]): string => `{"vehicles":[${vehicles.join(",")}]}`;

describe("parseBacklog", () => {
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
                    ingest_time: "2026-11-25T10:00:00.000Z",
                },
            ],
        });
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

    it("gives an empty list of reports for a frame with no vehicles", () => {
        const result = parseBacklog('{"vehicles":[]}');

        expect(result).toEqual({ kind: "reports", reports: [] });
    });
});
