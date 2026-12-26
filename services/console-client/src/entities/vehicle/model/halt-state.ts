import { isNil } from "es-toolkit";

import type { VehicleHaltEvent, VehiclePositionEvent } from "@/shared/api";

import { getVehicleKey, type VehicleTrail } from "./vehicle-state";

/** One Vehicle's newest halt at a Stop, running or ended. */
export type Halt = {
    readonly mode: string;
    /** The position of the arrival, longitude first. */
    readonly position: readonly [number, number];
    readonly startMs: number;
    readonly endMs: number | null;
    /** Event time of the newest arrival or departure taken; one that is not later changes nothing. */
    readonly stopEventMs: number;
};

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
 * Takes the arrivals and departures: of each Vehicle the newest by Event time decides. A departure with
 * no halt held is kept as an ended halt of no length, so that an older arrival cannot open one after it.
 */
export const applyHaltEvents = (
    halts: ReadonlyMap<string, Halt>,
    events: readonly VehicleHaltEvent[],
): ReadonlyMap<string, Halt> => {
    const next = new Map(halts);
    for (const event of events) {
        const eventMs = Date.parse(event.event_time);
        const key = getVehicleKey(event);
        const held = next.get(key);
        if (!Number.isFinite(eventMs) || (!isNil(held) && eventMs <= held.stopEventMs)) {
            continue;
        }
        if (!event.halted && !isNil(held)) {
            // A move may have ended the halt before the departure did.
            next.set(key, { ...held, endMs: Math.min(held.endMs ?? eventMs, eventMs), stopEventMs: eventMs });
            continue;
        }
        const { latitude, longitude } = event;
        if (isNil(latitude) || isNil(longitude)) {
            continue;
        }
        next.set(key, {
            mode: event.mode,
            position: [longitude, latitude],
            startMs: eventMs,
            endMs: event.halted ? null : eventMs,
            stopEventMs: eventMs,
        });
    }
    return next;
};

/**
 * Ends each halt at the Event time of the first report after its start that is more than `departureMetres`
 * from its position, also a halt that a departure ended later than that.
 */
export const applyPositionsToHalts = (
    halts: ReadonlyMap<string, Halt>,
    reports: readonly VehiclePositionEvent[],
    departureMetres: number,
): ReadonlyMap<string, Halt> => {
    const next = new Map(halts);
    for (const report of reports) {
        const key = getVehicleKey(report);
        const held = next.get(key);
        if (isNil(held)) {
            continue;
        }
        const eventMs = Date.parse(report.event_time);
        const during = eventMs > held.startMs && eventMs < (held.endMs ?? Infinity);
        if (during && calculateDistanceMetres(held.position, report.longitude, report.latitude) > departureMetres) {
            next.set(key, { ...held, endMs: eventMs });
        }
    }
    return next;
};

/**
 * The rings to draw: none before the timeline has its origin, and none for a halt that ended more than
 * `trailSeconds` behind the newest event. A halt that has not ended stays, however long it has lasted.
 */
export const createHaltRings = (
    halts: ReadonlyMap<string, Halt>,
    firstEventMs: number | null,
    newestSeconds: number | null,
    trailSeconds: number,
): readonly HaltRing[] => {
    if (isNil(firstEventMs) || isNil(newestSeconds)) {
        return [];
    }
    const toSeconds = (ms: number): number => (ms - firstEventMs) / 1000;
    const rings: HaltRing[] = [];
    for (const [key, { mode, position, startMs, endMs }] of halts) {
        const startSeconds = toSeconds(startMs);
        const endSeconds = isNil(endMs) ? OPEN_END_SECONDS : toSeconds(endMs);
        if (endSeconds > startSeconds && endSeconds >= newestSeconds - trailSeconds) {
            rings.push({ key, mode, position, startSeconds, endSeconds });
        }
    }
    return rings;
};

/** Stub: not yet implemented. */
export const removeOldHalts = (
    halts: ReadonlyMap<string, Halt>,
    _firstEventMs: number | null,
    _newestSeconds: number | null,
    _trailSeconds: number,
): ReadonlyMap<string, Halt> => halts;

/** Stub: not yet implemented. */
export const createPastHaltRings = (
    _halts: ReadonlyMap<string, Halt>,
    _trails: readonly VehicleTrail[],
    _firstEventMs: number | null,
): readonly HaltRing[] => [];
