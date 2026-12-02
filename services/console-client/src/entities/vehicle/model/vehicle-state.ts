import type { VehiclePositionEvent } from "@/shared/api";
import { PROJECT_SETTINGS } from "@/shared/config";
import { calculateDistanceMetres } from "@/shared/lib";

/**
 * The recent positions of one vehicle, for deck.gl's TripsLayer. `eventSeconds` holds the Event
 * time of each point in seconds from the first report the store saw, because the layer keeps them
 * as 32-bit floats and an epoch time would lose precision. The Event time is capped at the
 * report's Ingest time plus project.toml's trail.max_event_ahead_seconds. A vehicle has one trail
 * item per unbroken run of points, because a gap or a jump between two points breaks the trail.
 * The map colours a trail by `mode`, the mode of the vehicle's first report.
 */
export type VehicleTrail = {
    readonly key: string;
    readonly mode: string;
    readonly path: readonly (readonly [number, number])[];
    readonly eventSeconds: readonly number[];
};

type Points = {
    readonly mode: string;
    readonly path: readonly (readonly [number, number])[];
    readonly eventSeconds: readonly number[];
    /** Per point: joined to the previous point, aligned with `path`. False for a first point and a break. */
    readonly joinedToPrevious: readonly boolean[];
};

/** What the store keeps: the latest message of each vehicle and its recent points. */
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

/** The key of a vehicle: operator_id/vehicle_number. */
export const getVehicleKey = (message: VehiclePositionEvent): string =>
    `${message.operator_id}/${message.vehicle_number}`;

const compareByKey = ([a]: readonly [string, unknown], [b]: readonly [string, unknown]): number => {
    if (a < b) {
        return -1;
    }
    return a > b ? 1 : 0;
};

/**
 * Whether a point joins the point before it: there is one, the time since it is above 0 and at
 * most trail.max_gap_seconds, and the move implies at most trail.max_speed_ms.
 */
const isJoinedToPrevious = (
    earlier: readonly [number, number] | undefined,
    earlierSeconds: number | undefined,
    point: readonly [number, number],
    seconds: number,
): boolean => {
    if (earlier === undefined || earlierSeconds === undefined) {
        return false;
    }
    const elapsed = seconds - earlierSeconds;
    // By multiplication, so an elapsed time of zero cannot divide.
    return (
        elapsed > 0 &&
        elapsed <= PROJECT_SETTINGS.trail.max_gap_seconds &&
        calculateDistanceMetres(earlier, point) <= PROJECT_SETTINGS.trail.max_speed_ms * elapsed
    );
};

/**
 * The vehicle's points with the report added. A report with the same event time as the last point
 * replaces that point, which is then joined or broken against the point before it like any other
 * report. Otherwise the point is appended and the oldest points beyond the limits are dropped.
 */
const applyPoint = (
    held: Points | undefined,
    message: VehiclePositionEvent,
    seconds: number,
    limits: TrailLimits,
): Points => {
    const trail: Points = held ?? { mode: message.mode, path: [], eventSeconds: [], joinedToPrevious: [] };
    const point: [number, number] = [message.longitude, message.latitude];
    if (trail.eventSeconds.at(-1) === seconds) {
        const replacementJoined = isJoinedToPrevious(trail.path.at(-2), trail.eventSeconds.at(-2), point, seconds);
        return {
            ...trail,
            path: [...trail.path.slice(0, -1), point],
            joinedToPrevious: [...trail.joinedToPrevious.slice(0, -1), replacementJoined],
        };
    }
    const last = trail.path.at(-1);
    if (last?.[0] === point[0] && last[1] === point[1]) {
        const previous = trail.path.at(-2);
        const holding = previous?.[0] === point[0] && previous[1] === point[1];
        if (holding) {
            // The vehicle has stood here since before the last point: the hold's end moves to this report.
            return { ...trail, eventSeconds: [...trail.eventSeconds.slice(0, -1), seconds] };
        }
        if (seconds - (trail.eventSeconds.at(-1) ?? seconds) <= PROJECT_SETTINGS.trail.max_repeat_seconds) {
            // A stale repeat: no point, so the head keeps moving towards the next distinct position.
            return trail;
        }
    }
    const joined = isJoinedToPrevious(trail.path.at(-1), trail.eventSeconds.at(-1), point, seconds);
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
 * A message older by event time than the one held is ignored; an equal one replaces it, and its
 * point is joined to the trail or breaks it like any other report's.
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
        const held = latest.get(key);
        if (held !== undefined && Date.parse(message.event_time) < Date.parse(held.event_time)) {
            continue;
        }
        latest.set(key, message);
        changed = true;

        const eventMs = Date.parse(message.event_time);
        const ingestMs = Date.parse(message.ingest_time);
        /*
         * The platform's clock is the one to trust, so an Event time more than the allowed lead past
         * its Ingest time is placed at that limit instead.
         */
        const placedMs = Math.min(eventMs, ingestMs + PROJECT_SETTINGS.trail.max_event_ahead_seconds * 1000);
        /*
         * A time that does not parse is NaN, and the smaller of a number and NaN is NaN; as the origin
         * it would keep every later value of event seconds and the playhead at NaN for the rest of the
         * session, so such a report keeps its latest message and adds no point.
         */
        if (!Number.isFinite(placedMs)) {
            continue;
        }
        firstEventMs ??= placedMs;
        const seconds = (placedMs - firstEventMs) / 1000;
        newestSeconds = Math.max(newestSeconds ?? seconds, seconds);
        points.set(key, applyPoint(points.get(key), message, seconds, limits));
    }
    return changed ? { latest, points, firstEventMs, newestSeconds } : state;
};

/**
 * Removes every vehicle whose newest report's Ingest time is more than `trailSeconds` behind the
 * newest Ingest time of any vehicle in the state. Silent is measured by Ingest time, the
 * platform's clock (the glossary's Vehicle age), against the stream's own newest Ingest time and
 * not the browser's clock; so a dead stream, whose newest Ingest time stops advancing, evicts
 * nothing and keeps its last picture. This bounds memory; it is not SERVE-08's 30 s display rule.
 * A vehicle whose Ingest time does not parse cannot be measured and is kept.
 */
export const removeSilentVehicles = (state: VehicleState, trailSeconds: number): VehicleState => {
    const ingestMs = new Map<string, number>();
    for (const [key, message] of state.latest) {
        ingestMs.set(key, Date.parse(message.ingest_time));
    }
    // A NaN would poison the maximum and stop every eviction, so only finite times count.
    const finite = [...ingestMs.values()].filter(Number.isFinite);
    if (finite.length === 0) {
        return state;
    }
    const newest = Math.max(...finite);
    const silent = [...ingestMs].filter(([, ms]) => Number.isFinite(ms) && newest - ms > trailSeconds * 1000);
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

/** The held messages ordered by key. */
export const selectSnapshot = (state: VehicleState): readonly VehiclePositionEvent[] =>
    [...state.latest.entries()].sort(compareByKey).map(([, message]) => message);

/**
 * One trail per unbroken run of two or more points of each vehicle, ordered by key and then by
 * time. A point that is not joined to the previous one starts a new run.
 */
export const selectTrails = (state: VehicleState): readonly VehicleTrail[] => {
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

/** The newest event time of any vehicle, in seconds from the first report; null before one. */
export const selectNewestEventSeconds = (state: VehicleState): number | null => state.newestSeconds;
