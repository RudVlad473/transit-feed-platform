import { isNil, isPlainObject } from "es-toolkit";

import type { VehicleBacklogEvent, VehicleHaltEvent, VehiclePositionEvent } from "@/shared/api";

import { BACKLOG_KIND } from "./backlog-kind";
import { getVehicleKey } from "./vehicle-state";

export type BacklogResult =
    | {
          readonly kind: "reports";
          readonly reports: readonly VehiclePositionEvent[];
          /**
           * The arrivals and departures of the listed halts, each Vehicle's in time order: of the ended halts
           * both events, then of the halts running at the connect the arrival.
           */
          readonly halts: readonly VehicleHaltEvent[];
      }
    | { readonly kind: "rejected"; readonly reason: string };

type BacklogVehicle = VehicleBacklogEvent["vehicles"][number];

type Timed = { readonly timeMs: number; readonly report: VehiclePositionEvent };

const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

// A time outside the range of a Date makes no valid instant; toISOString would throw on it.
const isInstantMs = (value: unknown): value is number =>
    isFiniteNumber(value) && !Number.isNaN(new Date(value).getTime());

/**
 * A point of the backlog as the report it stands for. The frame holds key, mode and position, so every
 * other field is null, as for a report that did not carry it. The Ingest time is the Vehicle's newest one,
 * which the frame gives once for all its points.
 */
const createReport = (
    vehicle: Pick<BacklogVehicle, "operator_id" | "vehicle_number" | "mode" | "ingest_time_ms">,
    timeMs: number,
    latitude: number,
    longitude: number,
): VehiclePositionEvent => {
    return {
        operator_id: vehicle.operator_id,
        vehicle_number: vehicle.vehicle_number,
        mode: vehicle.mode,
        route_id: null,
        designation: null,
        direction: null,
        latitude,
        longitude,
        heading_degrees: null,
        speed_ms: null,
        delay_seconds: null,
        event_time: new Date(timeMs).toISOString(),
        ingest_time: new Date(vehicle.ingest_time_ms).toISOString(),
    };
};

const extractTimedPoints = (entry: unknown): readonly Timed[] => {
    if (!isPlainObject(entry)) {
        return [];
    }
    const { operator_id: operatorId, vehicle_number: vehicleNumber, mode, points } = entry;
    const { ingest_time_ms: ingestTimeMs } = entry;
    if (
        typeof operatorId !== "string" ||
        typeof vehicleNumber !== "string" ||
        typeof mode !== "string" ||
        !isInstantMs(ingestTimeMs) ||
        !Array.isArray(points)
    ) {
        return [];
    }
    const vehicle = { operator_id: operatorId, vehicle_number: vehicleNumber, mode, ingest_time_ms: ingestTimeMs };
    const timed: Timed[] = [];
    for (const point of points as unknown[]) {
        if (!Array.isArray(point) || point.length !== 3) {
            continue;
        }
        const [timeMs, latitude, longitude] = point as unknown[];
        if (!isInstantMs(timeMs) || !isFiniteNumber(latitude) || !isFiniteNumber(longitude)) {
            continue;
        }
        timed.push({ timeMs, report: createReport(vehicle, timeMs, latitude, longitude) });
    }
    return timed;
};

/** The event that began a listed halt, or null for an entry that lacks one of its fields. */
const createArrival = (entry: unknown): VehicleHaltEvent | null => {
    if (!isPlainObject(entry)) {
        return null;
    }
    const { operator_id: operatorId, vehicle_number: vehicleNumber, mode, event_time: eventTime } = entry;
    const { latitude, longitude } = entry;
    if (
        typeof operatorId !== "string" ||
        typeof vehicleNumber !== "string" ||
        typeof mode !== "string" ||
        typeof eventTime !== "string" ||
        !isFiniteNumber(latitude) ||
        !isFiniteNumber(longitude)
    ) {
        return null;
    }
    const vehicle = { operator_id: operatorId, vehicle_number: vehicleNumber, mode };
    return { ...vehicle, halted: true, event_time: eventTime, latitude, longitude };
};

const extractHalt = (entry: unknown): readonly VehicleHaltEvent[] => {
    const arrival = createArrival(entry);
    if (isNil(arrival)) {
        console.warn("backlog halt skipped: malformed entry");
        return [];
    }
    return [arrival];
};

/** An ended halt as its arrival and its departure. */
const extractEndedHalt = (entry: unknown): readonly VehicleHaltEvent[] => {
    const arrival = createArrival(entry);
    const endTime: unknown = isPlainObject(entry) ? entry.end_time : null;
    // Without an end after its start the halt would stay running: a departure that is not later does not count.
    if (isNil(arrival) || typeof endTime !== "string" || !(Date.parse(endTime) > Date.parse(arrival.event_time))) {
        console.warn("backlog ended halt skipped: malformed entry");
        return [];
    }
    return [arrival, { ...arrival, halted: false, event_time: endTime }];
};

const compareByEventTime = (a: VehicleHaltEvent, b: VehicleHaltEvent): number =>
    Date.parse(a.event_time) - Date.parse(b.event_time);

const compareByTimeThenKey = (a: Timed, b: Timed): number => {
    if (a.timeMs !== b.timeMs) {
        return a.timeMs - b.timeMs;
    }
    const keyA = getVehicleKey(a.report);
    const keyB = getVehicleKey(b.report);
    if (keyA < keyB) {
        return -1;
    }
    return keyA > keyB ? 1 : 0;
};

/**
 * Turns the text of a vehicle-backlog event into reports, oldest first, so that the store's first
 * report is the oldest point and every vehicle's points arrive in order (the store appends points
 * in the order it is given them), and into the halts it lists. console-server is the validating party:
 * only what the conversion needs is checked, and a malformed point or halt is skipped.
 */
export const parseBacklog = (data: string): BacklogResult => {
    let value: unknown;
    try {
        value = JSON.parse(data);
    } catch (error) {
        if (error instanceof SyntaxError) {
            return { kind: BACKLOG_KIND.REJECTED, reason: `message is not valid JSON: ${error.message}` };
        }
        throw error;
    }
    return parseBacklogValue(value);
};

/** `parseBacklog` for a frame already read from its JSON, so that a caller reading more of it parses it once. */
export const parseBacklogValue = (value: unknown): BacklogResult => {
    if (!isPlainObject(value) || !Array.isArray(value.vehicles)) {
        return { kind: BACKLOG_KIND.REJECTED, reason: "no vehicles list" };
    }
    if (!Array.isArray(value.halts)) {
        return { kind: BACKLOG_KIND.REJECTED, reason: "no halts list" };
    }
    const timed = (value.vehicles as unknown[]).flatMap(extractTimedPoints).sort(compareByTimeThenKey);
    // A frame from a server that lists no ended halts has none. They ended before a running halt began.
    const endedHalts: unknown[] = Array.isArray(value.ended_halts) ? value.ended_halts : [];
    const ended = endedHalts.flatMap(extractEndedHalt).sort(compareByEventTime);
    const halts = [...ended, ...(value.halts as unknown[]).flatMap(extractHalt)];
    return { kind: BACKLOG_KIND.REPORTS, reports: timed.map((point) => point.report), halts };
};
