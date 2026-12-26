import { isNil } from "es-toolkit";

import type { VehicleHaltEvent, VehiclePositionEvent } from "@/shared/api";

import { getVehicleKey, type VehicleTrail } from "./vehicle-state";

/** One halt of a Vehicle at a Stop, running or ended. */
export type Halt = {
    readonly mode: string;
    /** The position of the arrival, longitude first. */
    readonly position: readonly [number, number];
    readonly startMs: number;
    readonly endMs: number | null;
    /** Event time of the newest arrival or departure taken; one that is not later changes nothing. */
    readonly stopEventMs: number;
};

/** Each Vehicle's halts of the last trail, oldest first. Only the last one can be running. */
export type Halts = ReadonlyMap<string, readonly Halt[]>;

/** A halt on the trails' timeline, in seconds from the first report the store saw. */
export type HaltRing = {
    readonly key: string;
    readonly mode: string;
    readonly position: readonly [number, number];
    readonly startSeconds: number;
    readonly endSeconds: number;
};

/** The end of a halt that has none yet: finite, and exact as the 32-bit float the GPU filter compares. */
export const OPEN_END_SECONDS = 1e9;

const EARTH_RADIUS_METRES = 6_371_000;
const RADIANS_PER_DEGREE = Math.PI / 180;

// Equirectangular approximation: far below a metre of error over the tens of metres a halt is judged on.
const calculateDistanceMetres = (from: readonly [number, number], longitude: number, latitude: number): number => {
    const [fromLongitude, fromLatitude] = from;
    const meanLatitude = ((fromLatitude + latitude) / 2) * RADIANS_PER_DEGREE;
    const east = (longitude - fromLongitude) * RADIANS_PER_DEGREE * Math.cos(meanLatitude);
    const north = (latitude - fromLatitude) * RADIANS_PER_DEGREE;
    return Math.hypot(east, north) * EARTH_RADIUS_METRES;
};

/**
 * Takes the arrivals and departures. Of each Vehicle only an event newer by Event time than every one taken
 * counts: an arrival begins a halt, replacing one still running, as the server pairs them, and a departure ends
 * the newest. A departure with no halt held is kept as an ended halt of no length, so that an older arrival
 * cannot open one after it. The map given is returned when no event counts.
 */
export const applyHaltEvents = (halts: Halts, events: readonly VehicleHaltEvent[]): Halts => {
    const next = new Map(halts);
    let changed = false;
    for (const event of events) {
        const eventMs = Date.parse(event.event_time);
        const key = getVehicleKey(event);
        const held = next.get(key) ?? [];
        const newest = held.at(-1);
        if (!Number.isFinite(eventMs) || (!isNil(newest) && eventMs <= newest.stopEventMs)) {
            continue;
        }
        if (!event.halted && !isNil(newest)) {
            // A move may have ended the halt before the departure did.
            const endMs = Math.min(newest.endMs ?? eventMs, eventMs);
            next.set(key, [...held.slice(0, -1), { ...newest, endMs, stopEventMs: eventMs }]);
            changed = true;
            continue;
        }
        const { latitude, longitude } = event;
        if (isNil(latitude) || isNil(longitude)) {
            continue;
        }
        const earlier = !isNil(newest) && isNil(newest.endMs) ? held.slice(0, -1) : held;
        next.set(key, [
            ...earlier,
            {
                mode: event.mode,
                position: [longitude, latitude],
                startMs: eventMs,
                endMs: event.halted ? null : eventMs,
                stopEventMs: eventMs,
            },
        ]);
        changed = true;
    }
    return changed ? next : halts;
};

/**
 * Ends each halt at the Event time of the first report after its start that is more than `departureMetres`
 * from its position, also a halt that a departure ended later than that.
 */
export const applyPositionsToHalts = (
    halts: Halts,
    reports: readonly VehiclePositionEvent[],
    departureMetres: number,
): Halts => {
    const next = new Map(halts);
    for (const report of reports) {
        const key = getVehicleKey(report);
        const held = next.get(key);
        if (isNil(held)) {
            continue;
        }
        const eventMs = Date.parse(report.event_time);
        const isLeft = (halt: Halt): boolean =>
            eventMs > halt.startMs &&
            eventMs < (halt.endMs ?? Infinity) &&
            calculateDistanceMetres(halt.position, report.longitude, report.latitude) > departureMetres;
        if (held.some(isLeft)) {
            next.set(
                key,
                held.map((halt) => (isLeft(halt) ? { ...halt, endMs: eventMs } : halt)),
            );
        }
    }
    return next;
};

const createRing = (key: string, { mode, position, startMs, endMs }: Halt, firstEventMs: number): HaltRing => ({
    key,
    mode,
    position,
    startSeconds: (startMs - firstEventMs) / 1000,
    endSeconds: isNil(endMs) ? OPEN_END_SECONDS : (endMs - firstEventMs) / 1000,
});

/**
 * The rings of the newest halts: none before the timeline has its origin, and none for a halt that ended more
 * than `trailSeconds` behind the newest event. A halt that has not ended stays, however long it has lasted.
 */
export const createHaltRings = (
    halts: Halts,
    firstEventMs: number | null,
    newestSeconds: number | null,
    trailSeconds: number,
): readonly HaltRing[] => {
    if (isNil(firstEventMs) || isNil(newestSeconds)) {
        return [];
    }
    const rings: HaltRing[] = [];
    for (const [key, held] of halts) {
        const newest = held.at(-1);
        if (isNil(newest)) {
            continue;
        }
        const ring = createRing(key, newest, firstEventMs);
        if (ring.endSeconds > ring.startSeconds && ring.endSeconds >= newestSeconds - trailSeconds) {
            rings.push(ring);
        }
    }
    return rings;
};

/**
 * Drops the halts that ended more than `trailSeconds` behind the newest event, so that the lists do not grow
 * with the page's age. Each Vehicle's newest halt stays, however old: it keeps an older event from counting.
 */
export const removeOldHalts = (
    halts: Halts,
    firstEventMs: number | null,
    newestSeconds: number | null,
    trailSeconds: number,
): Halts => {
    if (isNil(firstEventMs) || isNil(newestSeconds)) {
        return halts;
    }
    return new Map(
        [...halts].map(([key, held]) => [
            key,
            held.filter(
                (halt, index) =>
                    index === held.length - 1 ||
                    createRing(key, halt, firstEventMs).endSeconds >= newestSeconds - trailSeconds,
            ),
        ]),
    );
};

/**
 * The rings of the halts that have ended on a drawn trail: none for a running one, and none for one that ended
 * before the oldest point its Vehicle's trail still draws. How much of the trail shows is the map's filter's.
 */
export const createPastHaltRings = (
    halts: Halts,
    trails: readonly VehicleTrail[],
    firstEventMs: number | null,
): readonly HaltRing[] => {
    if (isNil(firstEventMs)) {
        return [];
    }
    const oldestDrawnSeconds = new Map<string, number>();
    for (const { key, eventSeconds } of trails) {
        const first = eventSeconds[0] ?? Number.POSITIVE_INFINITY;
        oldestDrawnSeconds.set(key, Math.min(oldestDrawnSeconds.get(key) ?? first, first));
    }
    const rings: HaltRing[] = [];
    for (const [key, oldest] of oldestDrawnSeconds) {
        for (const halt of halts.get(key) ?? []) {
            const ring = createRing(key, halt, firstEventMs);
            const hasEnded = !isNil(halt.endMs) && ring.endSeconds > ring.startSeconds;
            if (hasEnded && ring.endSeconds >= oldest) {
                rings.push(ring);
            }
        }
    }
    return rings;
};
