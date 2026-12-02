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
 * `newestEventSeconds` is the newest event time on the trails' timeline and `takenAtMs` the
 * wall-clock time of the tick, so the map can carry the playhead forward between ticks.
 * `arrivalsMs` is the `performance.now()` at which each live message of this batch arrived, for the
 * debug readout; a backlog snapshot has none, because the backlog is history and not a live arrival.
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
};

const EMPTY_LIVE: LiveSnapshot = { vehicles: [], trails: [], newestEventSeconds: null, takenAtMs: 0, arrivalsMs: [] };

/** The latest message of each vehicle, keyed by operator_id/vehicle_number, and its recent trail. */
export const createVehicleStore = (options: VehicleStoreOptions = {}): StoreApi<VehicleStore> => {
    const limits: TrailLimits = {
        trailSeconds: options.trailSeconds ?? PROJECT_SETTINGS.trail.seconds,
        maxPoints: options.maxPoints ?? PROJECT_SETTINGS.trail.max_points,
    };
    return createStore<VehicleStore>()((set, get) => ({
        ...EMPTY_STATE,
        live: EMPTY_LIVE,
        applyBatch: (reports, nowMs, arrivalsMs = []) => {
            if (reports.length === 0) {
                return;
            }
            const state = removeSilentVehicles(applyReports(get(), reports, limits), limits.trailSeconds);
            set({
                ...state,
                live: {
                    vehicles: selectSnapshot(state),
                    trails: selectTrails(state),
                    newestEventSeconds: selectNewestEventSeconds(state),
                    takenAtMs: nowMs,
                    arrivalsMs,
                },
            });
        },
    }));
};

/** The page's one store; createVehicleStore builds separate ones, as the store tests do. */
export const vehicleStore = createVehicleStore();
