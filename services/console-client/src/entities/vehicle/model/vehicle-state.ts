import { isNil } from "es-toolkit";

import type { VehiclePositionEvent } from "@/shared/api";
import { PROJECT_SETTINGS } from "@/shared/config";

/**
 * One unbroken run of a vehicle's recent positions, for deck.gl's TripsLayer. `mode` is the first report's.
 * `eventSeconds` counts from the first report the store saw (32-bit floats would lose epoch precision).
 */
export type VehicleTrail = {
    readonly key: string;
    readonly mode: string;
    readonly path: readonly (readonly [number, number])[];
    readonly eventSeconds: readonly number[];
};

/** A live report's times: on the trails' timeline, and as epoch milliseconds. */
export type LiveReport = {
    readonly eventSeconds: number;
    readonly eventMs: number;
    readonly ingestMs: number;
};

type Points = {
    readonly mode: string;
    readonly path: readonly (readonly [number, number])[];
    readonly eventSeconds: readonly number[];
    /** Per point: joined to the previous point, aligned with `path`. False for a first point and a break. */
    readonly joinedToPrevious: readonly boolean[];
};

export type VehicleState = {
    readonly latest: ReadonlyMap<string, VehiclePositionEvent>;
    readonly points: ReadonlyMap<string, Points>;
    readonly firstEventMs: number | null;
    readonly newestSeconds: number | null;
};

/** How much a trail keeps; the other limits are project.toml's and are read where they apply. */
export type TrailLimits = {
    readonly trailSeconds: number;
    readonly maxPoints: number;
};

export const EMPTY_STATE: VehicleState = {
    latest: new Map(),
    points: new Map(),
    firstEventMs: null,
    newestSeconds: null,
};

export const getVehicleKey = (message: Pick<VehiclePositionEvent, "operator_id" | "vehicle_number">): string =>
    `${message.operator_id}/${message.vehicle_number}`;

const compareByKey = ([a]: readonly [string, unknown], [b]: readonly [string, unknown]): number => {
    if (a < b) {
        return -1;
    }
    return a > b ? 1 : 0;
};

/** A point joins the previous one when it is later than it by at most project.toml's trail.max_gap_seconds. */
const isJoinedToPrevious = (earlierSeconds: number | undefined, seconds: number): boolean => {
    if (isNil(earlierSeconds)) {
        return false;
    }
    const elapsed = seconds - earlierSeconds;
    return elapsed > 0 && elapsed <= PROJECT_SETTINGS.trail.max_gap_seconds;
};

/**
 * The vehicle's points with the report appended and the oldest points beyond the limits dropped. The
 * refinement processor has already left out the reports that must not become points.
 */
const applyPoint = (
    held: Points | undefined,
    message: VehiclePositionEvent,
    seconds: number,
    limits: TrailLimits,
): Points => {
    const trail: Points = held ?? { mode: message.mode, path: [], eventSeconds: [], joinedToPrevious: [] };
    const point: [number, number] = [message.longitude, message.latitude];
    const joined = isJoinedToPrevious(trail.eventSeconds.at(-1), seconds);
    const path = [...trail.path, point];
    const eventSeconds = [...trail.eventSeconds, seconds];
    const joinedToPrevious = [...trail.joinedToPrevious, joined];

    const cutoff = seconds - limits.trailSeconds;
    let drop = Math.max(0, eventSeconds.length - limits.maxPoints);
    while (drop < eventSeconds.length && (eventSeconds[drop] ?? seconds) < cutoff) {
        drop += 1;
    }
    return {
        mode: trail.mode,
        path: path.slice(drop),
        eventSeconds: eventSeconds.slice(drop),
        joinedToPrevious: joinedToPrevious.slice(drop),
    };
};

/**
 * Takes the reports in order: each replaces the vehicle's held message and adds a point at its Event
 * time. What a report may be, in order and in time, is the refinement processor's rule, not this one's.
 */
export const applyReports = (
    state: VehicleState,
    messages: readonly VehiclePositionEvent[],
    limits: TrailLimits,
): VehicleState => {
    /*
     * The two maps are copied once for the whole batch and written in place, so the cost of a
     * report does not grow with the number of vehicles; the copies never leave this function
     * until it returns them.
     */
    const latest = new Map(state.latest);
    const points = new Map(state.points);
    let firstEventMs = state.firstEventMs;
    let newestSeconds = state.newestSeconds;
    let changed = false;
    for (const message of messages) {
        const key = getVehicleKey(message);
        latest.set(key, message);
        changed = true;

        const eventMs = Date.parse(message.event_time);
        /*
         * A time that does not parse is NaN; as the origin it would keep every later value of event
         * seconds and the playhead at NaN for the rest of the session, so such a report keeps its
         * latest message and adds no point.
         */
        if (!Number.isFinite(eventMs)) {
            continue;
        }
        firstEventMs ??= eventMs;
        const seconds = (eventMs - firstEventMs) / 1000;
        newestSeconds = Math.max(newestSeconds ?? seconds, seconds);
        points.set(key, applyPoint(points.get(key), message, seconds, limits));
    }
    return changed ? { latest, points, firstEventMs, newestSeconds } : state;
};

/** The times of the reports whose two both parse, on the timeline that starts at `firstEventMs`. */
export const createLiveReports = (
    messages: readonly VehiclePositionEvent[],
    firstEventMs: number | null,
): readonly LiveReport[] => {
    if (isNil(firstEventMs)) {
        return [];
    }
    return messages.flatMap((message) => {
        const eventMs = Date.parse(message.event_time);
        const ingestMs = Date.parse(message.ingest_time);
        return Number.isFinite(eventMs) && Number.isFinite(ingestMs)
            ? [{ eventSeconds: (eventMs - firstEventMs) / 1000, eventMs, ingestMs }]
            : [];
    });
};

/** The newest Ingest time of the held messages; null when none of them has one that parses. */
export const getNewestIngestMs = (latest: VehicleState["latest"]): number | null => {
    // A NaN would poison the maximum, so only finite times count.
    const finite = [...latest.values()].map((message) => Date.parse(message.ingest_time)).filter(Number.isFinite);
    return finite.length === 0 ? null : Math.max(...finite);
};

/**
 * Removes the vehicles whose Vehicle age is over the limit.
 *
 * Age is measured by Ingest time against the newest Ingest time in the state, not the browser clock,
 * so a dead stream keeps its last picture. A vehicle whose Ingest time does not parse is kept.
 */
export const removeSilentVehicles = (state: VehicleState, vehicleAgeLimitSeconds: number): VehicleState => {
    const newest = getNewestIngestMs(state.latest);
    if (isNil(newest)) {
        return state;
    }
    // A NaN difference is not over the limit, which keeps a vehicle whose time does not parse.
    const silent = [...state.latest].filter(
        ([, message]) => newest - Date.parse(message.ingest_time) > vehicleAgeLimitSeconds * 1000,
    );
    if (silent.length === 0) {
        return state;
    }
    const latest = new Map(state.latest);
    const points = new Map(state.points);
    for (const [key] of silent) {
        latest.delete(key);
        points.delete(key);
    }
    return { ...state, latest, points };
};

/**
 * One trail per unbroken run of two or more points of each vehicle, ordered by key and then by
 * time. A point that is not joined to the previous one starts a new run.
 */
export const createTrails = (state: VehicleState): readonly VehicleTrail[] => {
    const trails: VehicleTrail[] = [];
    for (const [key, trail] of [...state.points.entries()].sort(compareByKey)) {
        let start = 0;
        for (let end = 1; end <= trail.path.length; end += 1) {
            if (end < trail.path.length && trail.joinedToPrevious[end] === true) {
                continue;
            }
            if (end - start >= 2) {
                trails.push({
                    key,
                    mode: trail.mode,
                    /*
                     * The points are never written after they are made, so a run shares them instead of
                     * copying each one: a tick would otherwise allocate a pair for every point of every trail.
                     */
                    path: trail.path.slice(start, end),
                    eventSeconds: trail.eventSeconds.slice(start, end),
                });
            }
            start = end;
        }
    }
    return trails;
};
