import { createStore, type StoreApi } from "zustand";

import type { VehiclePositionEvent } from "@/shared/api";
import { PROJECT_SETTINGS } from "@/shared/config";

import {
    applyReports,
    EMPTY_STATE,
    removeSilentVehicles,
    selectNewestEventSeconds,
    selectSnapshot,
    selectTrails,
    type TrailLimits,
    type VehicleState,
    type VehicleTrail,
} from "./vehicle-state";

export type VehicleStoreOptions = {
    readonly trailSeconds?: number;
    readonly maxPoints?: number;
};

/**
 * What the page shows at one tick, once a second and only when reports arrived.
 *
 * `newestEventSeconds` is on the trails' timeline; `takenAtMs` is wall-clock, so the map can carry the
 * playhead forward. `arrivalsMs` holds `performance.now()` arrivals and is empty for a backlog snapshot.
 */
export type LiveSnapshot = {
    readonly vehicles: readonly VehiclePositionEvent[];
    readonly trails: readonly VehicleTrail[];
    readonly newestEventSeconds: number | null;
    readonly takenAtMs: number;
    readonly arrivalsMs: readonly number[];
};

export type VehicleStore = VehicleState & {
    /** What the page shows; replaced once for a whole batch, so a render per message is avoided. */
    readonly live: LiveSnapshot;
    /**
     * Takes a batch of reports, in order, evicts the silent vehicles and replaces `live` with the state as
     * it stands at `nowMs`, carrying `arrivalsMs` (none by default). An empty batch changes nothing; a
     * batch that changes no vehicle still replaces `live`.
     */
    readonly applyBatch: (
        reports: readonly VehiclePositionEvent[],
        nowMs: number,
        arrivalsMs?: readonly number[],
    ) => void;
    /**
     * Replaces the vehicles and trails held with the backlog's reports, which a reconnect opens with, and
     * publishes `live` with no arrival times, also for an empty list, which says the server holds nothing.
     * The timeline origin is kept: the playhead never runs backwards, so a restarted timeline would leave
     * every trail behind it.
     */
    readonly replaceWithBacklog: (reports: readonly VehiclePositionEvent[], nowMs: number) => void;
};

const EMPTY_LIVE: LiveSnapshot = { vehicles: [], trails: [], newestEventSeconds: null, takenAtMs: 0, arrivalsMs: [] };

/** The state with its silent vehicles evicted, and the snapshot of it as it stands at `nowMs`. */
const publish = (
    state: VehicleState,
    trailSeconds: number,
    nowMs: number,
    arrivalsMs: readonly number[],
): Partial<VehicleStore> => {
    const kept = removeSilentVehicles(state, trailSeconds);
    return {
        ...kept,
        live: {
            vehicles: selectSnapshot(kept),
            trails: selectTrails(kept),
            newestEventSeconds: selectNewestEventSeconds(kept),
            takenAtMs: nowMs,
            arrivalsMs,
        },
    };
};

/** The latest message of each vehicle, keyed by operator_id/vehicle_number, and its recent trail. */
export const createVehicleStore = (options: VehicleStoreOptions = {}): StoreApi<VehicleStore> => {
    const limits: TrailLimits = {
        trailSeconds: options.trailSeconds ?? PROJECT_SETTINGS.trail.seconds,
        maxPoints: options.maxPoints ?? PROJECT_SETTINGS.trail.max_points,
    };
    return createStore<VehicleStore>()((set) => ({
        ...EMPTY_STATE,
        live: EMPTY_LIVE,
        applyBatch: (reports, nowMs, arrivalsMs = []) => {
            set((state) =>
                reports.length === 0
                    ? state
                    : publish(applyReports(state, reports, limits), limits.trailSeconds, nowMs, arrivalsMs),
            );
        },
        replaceWithBacklog: (reports, nowMs) => {
            set((state) =>
                publish(
                    applyReports({ ...EMPTY_STATE, firstEventMs: state.firstEventMs }, reports, limits),
                    limits.trailSeconds,
                    nowMs,
                    [],
                ),
            );
        },
    }));
};

export const vehicleStore = createVehicleStore();
