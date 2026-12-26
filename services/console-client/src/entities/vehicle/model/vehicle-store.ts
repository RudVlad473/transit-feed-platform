import { create, type StoreApi, type UseBoundStore } from "zustand";

import type { VehicleHaltEvent, VehiclePositionEvent } from "@/shared/api";
import { PROJECT_SETTINGS } from "@/shared/config";

import {
    applyHaltEvents,
    applyPositionsToHalts,
    createHaltRings,
    createPastHaltRings,
    type HaltRing,
    type Halts,
    removeOldHalts,
} from "./halt-state";
import {
    applyReports,
    createLiveReports,
    createTrails,
    EMPTY_STATE,
    getNewestIngestMs,
    type LiveReport,
    removeSilentVehicles,
    type TrailLimits,
    type VehicleState,
    type VehicleTrail,
} from "./vehicle-state";

export type VehicleStoreOptions = {
    readonly trailSeconds?: number;
    readonly maxPoints?: number;
};

export type VehicleStore = VehicleState & {
    /** Computed when reports are taken, not when read: a selector has to return the same reference. */
    readonly trails: readonly VehicleTrail[];
    /** Wall clock at which `trails` was computed, so the map can carry the playhead forward. */
    readonly snapshotAtMs: number;
    /** `performance.now()` at the receipt of each report of the last batch; empty for a backlog. */
    readonly receivedAtMs: readonly number[];
    /** The reports of the last batch of live reports; empty after a backlog, whose reports are history. */
    readonly lastLiveBatch: readonly LiveReport[];
    /** The newest Ingest time of the held position reports, null before any; a stop event does not move it. */
    readonly newestIngestMs: number | null;
    readonly halts: Halts;
    /** The newest halt of each Vehicle; computed when halts or reports are taken, as `trails` is. */
    readonly haltRings: readonly HaltRing[];
    /** The halts ended on a drawn trail; computed with `haltRings`. */
    readonly pastHaltRings: readonly HaltRing[];
    /**
     * Takes a batch of arrivals and departures and computes the rings. It leaves the trails and
     * `snapshotAtMs` alone: they say when reports were taken, and the playhead is carried forward from it.
     */
    readonly receiveHalts: (events: readonly VehicleHaltEvent[]) => void;
    /**
     * Takes a batch of reports, in order, evicts the silent vehicles with their halts and computes the trails
     * and rings as they stand at `nowMs`. An empty batch changes nothing; a batch that changes no vehicle
     * still computes them.
     */
    readonly receiveReports: (
        reports: readonly VehiclePositionEvent[],
        nowMs: number,
        receivedAtMs?: readonly number[],
    ) => void;
    /**
     * Replaces the vehicles, trails and halts held with the backlog's, which a reconnect opens with, also
     * for empty lists, which say the server holds nothing. The timeline origin is kept: the playhead
     * never runs backwards, so a restarted timeline would leave every trail behind it.
     */
    readonly receiveBacklog: (
        reports: readonly VehiclePositionEvent[],
        nowMs: number,
        haltEvents?: readonly VehicleHaltEvent[],
    ) => void;
};

/*
 * Only a Vehicle held in `latest` gets a ring. A halt can arrive before the Vehicle's first report, and the
 * backlog can list one for a Vehicle that has gone silent, which no eviction would ever remove. A past ring
 * needs a trail, which only a held Vehicle has.
 */
const createRings = (
    state: VehicleState,
    trails: readonly VehicleTrail[],
    halts: Halts,
    limits: TrailLimits,
): Pick<VehicleStore, "haltRings" | "pastHaltRings"> => ({
    haltRings: createHaltRings(
        new Map([...halts].filter(([key]) => state.latest.has(key))),
        state.firstEventMs,
        state.newestSeconds,
        limits.trailSeconds,
    ),
    pastHaltRings: createPastHaltRings(halts, trails, state.firstEventMs),
});

const createSnapshot = (
    state: VehicleState,
    halts: Halts,
    limits: TrailLimits,
    nowMs: number,
    receivedAtMs: readonly number[],
): Partial<VehicleStore> => {
    const kept = removeSilentVehicles(state, PROJECT_SETTINGS.vehicle.age_limit_seconds);
    const keptHalts = new Map(removeOldHalts(halts, kept.firstEventMs, kept.newestSeconds, limits.trailSeconds));
    for (const key of state.latest.keys()) {
        if (!kept.latest.has(key)) {
            keptHalts.delete(key);
        }
    }
    const trails = createTrails(kept);
    return {
        ...kept,
        trails,
        halts: keptHalts,
        ...createRings(kept, trails, keptHalts, limits),
        snapshotAtMs: nowMs,
        receivedAtMs,
        newestIngestMs: getNewestIngestMs(kept.latest),
    };
};

/** The latest message of each vehicle, keyed by operator_id/vehicle_number, and its recent trail. */
export const createVehicleStore = (options: VehicleStoreOptions = {}): UseBoundStore<StoreApi<VehicleStore>> => {
    const limits: TrailLimits = {
        trailSeconds: options.trailSeconds ?? PROJECT_SETTINGS.trail.seconds,
        maxPoints: options.maxPoints ?? PROJECT_SETTINGS.trail.max_points,
    };
    return create<VehicleStore>()((set) => ({
        ...EMPTY_STATE,
        trails: [],
        snapshotAtMs: 0,
        receivedAtMs: [],
        lastLiveBatch: [],
        newestIngestMs: null,
        halts: new Map(),
        haltRings: [],
        pastHaltRings: [],
        receiveHalts: (events) => {
            set((state) => {
                const halts = applyHaltEvents(state.halts, events);
                // Nothing counted: the arrays keep their identity, so the map uploads nothing.
                return halts === state.halts ? state : { halts, ...createRings(state, state.trails, halts, limits) };
            });
        },
        receiveReports: (reports, nowMs, receivedAtMs = []) => {
            set((state) => {
                if (reports.length === 0) {
                    return state;
                }
                const halts = applyPositionsToHalts(state.halts, reports, PROJECT_SETTINGS.halt.departure_metres);
                const vehicles = applyReports(state, reports, limits);
                return {
                    ...createSnapshot(vehicles, halts, limits, nowMs, receivedAtMs),
                    lastLiveBatch: createLiveReports(reports, vehicles.firstEventMs),
                };
            });
        },
        receiveBacklog: (reports, nowMs, haltEvents = []) => {
            set((state) => {
                const halts = applyPositionsToHalts(
                    applyHaltEvents(new Map(), haltEvents),
                    reports,
                    PROJECT_SETTINGS.halt.departure_metres,
                );
                const vehicles = applyReports({ ...EMPTY_STATE, firstEventMs: state.firstEventMs }, reports, limits);
                return { ...createSnapshot(vehicles, halts, limits, nowMs, []), lastLiveBatch: [] };
            });
        },
    }));
};

export const useVehicleStore = createVehicleStore();
